#include <SPI.h>
#include <LoRa.h>
#include <WiFi.h>
#include <FirebaseESP32.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <WiFiManager.h>  // <--- LIBRERÍA CLAVE

// === CONFIGURACIÓN FIREBASE ===
// (Esto sí se queda fijo, o podrías meterlo en el portal también, pero por ahora fijo está bien)
#define FIREBASE_HOST "torre-de-control-8a023-default-rtdb.firebaseio.com"
#define FIREBASE_AUTH "AIzaSyAlXOn0Ak1Z_9jB8fO-tlCO_O7mVxZOKdA"

// === PINES TTGO LORA32 (RST 23 Confirmado) ===
#define SCK 5
#define MISO 19
#define MOSI 27
#define SS 18
#define RST 23
#define DIO0 26
#define BAND 915E6

// Pantalla OLED
#define OLED_SDA 21
#define OLED_SCL 22
Adafruit_SSD1306 display(128, 64, &Wire, -1);

// Objetos
FirebaseData fbdo;
FirebaseConfig config;
FirebaseAuth auth;
WiFiManager wm;  // Objeto WiFiManager

// --- FUNCIÓN CALLBACK: Se ejecuta cuando entra en modo "Punto de Acceso" ---
// Esto sirve para avisar en la pantalla que necesitamos WiFi
void configModeCallback(WiFiManager *myWiFiManager) {
  Serial.println("Entrando en modo configuración");

  display.clearDisplay();
  display.setCursor(0, 0);
  display.println("⚠️ NO HAY WIFI");
  display.println("----------------");
  display.println("Conectate a:");
  display.print("SSID: ");
  display.println(myWiFiManager->getConfigPortalSSID());
  display.print("IP: ");
  display.println(WiFi.softAPIP());
  display.display();
}

void setup() {
  Serial.begin(115200);

  // 1. Iniciar OLED Primero (Para ver qué pasa)
  Wire.begin(OLED_SDA, OLED_SCL);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.clearDisplay();
  display.setTextColor(WHITE);
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println("Cargando sistema...");
  display.display();

  // 2. CONFIGURACIÓN WIFIMANAGER (La Magia)
  // Le decimos qué hacer si no encuentra red
  wm.setAPCallback(configModeCallback);

  // Si no se conecta en 3 minutos (180s), reinicia para intentar de nuevo
  wm.setConfigPortalTimeout(180);

  // Intentar conectar. Si falla, crea la red "TorreGateway_AP" sin contraseña
  // Si quieres contraseña ponla asi: wm.autoConnect("TorreGateway_AP", "12345678");
  if (!wm.autoConnect("TorreGateway_AP")) {
    Serial.println("Fallo al conectar y timeout alcanzado");
    display.clearDisplay();
    display.setCursor(0, 0);
    display.println("Error WiFi");
    display.println("Reiniciando...");
    display.display();
    delay(3000);
    ESP.restart();  // Reiniciar si nadie lo configuró
  }

  // 3. Si llegamos aquí, YA HAY WIFI
  Serial.println("✅ WiFi Conectado");
  display.clearDisplay();
  display.setCursor(0, 0);
  display.println("✅ WIFI OK!");
  display.print("IP: ");
  display.println(WiFi.localIP());
  display.display();
  delay(2000);

  // 4. Iniciar Firebase
  config.host = FIREBASE_HOST;
  config.signer.tokens.legacy_token = FIREBASE_AUTH;
  config.timeout.wifiReconnect = 10000;
  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);

  // 5. Iniciar LoRa
  SPI.begin(SCK, MISO, MOSI, SS);
  LoRa.setPins(SS, RST, DIO0);
  if (!LoRa.begin(BAND)) {
    Serial.println("Error LoRa");
    display.clearDisplay();
    display.setCursor(0, 0);
    display.println("❌ ERROR LORA");
    display.println("Revisar Hardware");
    display.display();
    while (1)
      ;
  }

  Serial.println("LoRa Escuchando...");
  display.clearDisplay();
  display.setCursor(0, 0);
  display.println("📡 GATEWAY LISTO");
  display.println("----------------");
  display.println("Esperando T-Beam...");
  display.display();
}

void loop() {
  int packetSize = LoRa.parsePacket();
  if (packetSize) {
    String receivedData = "";
    while (LoRa.available()) {
      receivedData += (char)LoRa.read();
    }
    Serial.println("Recibido: " + receivedData);
    processAndUpload(receivedData);
  }
}

// Función auxiliar para separar datos
String getValue(String data, char separator, int index) {
  int found = 0;
  int strIndex[] = { 0, -1 };
  int maxIndex = data.length() - 1;

  for (int i = 0; i <= maxIndex && found <= index; i++) {
    if (data.charAt(i) == separator || i == maxIndex) {
      found++;
      strIndex[0] = strIndex[1] + 1;
      strIndex[1] = (i == maxIndex) ? i + 1 : i;
    }
  }
  return found > index ? data.substring(strIndex[0], strIndex[1]) : "";
}

void processAndUpload(String data) {
  // 0:LAT, 1:LNG, 2:ALT, 3:SAT, 4:HDOP, 5:SPEED, 6:COURSE, 7:TIMESTAMP
  String sLat = getValue(data, ',', 0);
  String sLng = getValue(data, ',', 1);
  String sAlt = getValue(data, ',', 2);
  String sSat = getValue(data, ',', 3);
  String sHdop = getValue(data, ',', 4);
  String sSpeed = getValue(data, ',', 5);
  String sCourse = getValue(data, ',', 6);
  String sTime = getValue(data, ',', 7);

  if (sLat == "" || sLng == "") return;

  // 1. Mostrar en OLED
  display.clearDisplay();
  display.setCursor(0, 0);
  display.print("Vel: ");
  display.print(sSpeed);
  display.println("km/h");
  display.print("Sat: ");
  display.println(sSat);
  display.print("Lat: ");
  display.println(sLat);
  display.print("Lng: ");
  display.println(sLng);
  display.println(">> Subiendo...");
  display.display();

  // 2. Subir JSON
  FirebaseJson json;
  json.set("latitude", sLat.toDouble());
  json.set("longitude", sLng.toDouble());
  json.set("altitude", sAlt.toDouble());
  json.set("satellites", sSat.toInt());
  json.set("hdop", sHdop.toDouble());
  json.set("speed", sSpeed.toDouble());
  json.set("course", sCourse.toDouble());
  json.set("timestamp", sTime);

  json.set("lora_rssi", LoRa.packetRssi());
  json.set("wifi_rssi", WiFi.RSSI());

  String path = "/devices/tbeam_001";

  if (Firebase.setJSON(fbdo, path, json)) {
    Serial.println("✅ Firebase Actualizado!");
    display.setCursor(0, 55);
    display.println("FIREBASE: OK");
  } else {
    Serial.print("❌ Error: ");
    Serial.println(fbdo.errorReason());
  }
  display.display();
}