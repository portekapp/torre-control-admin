#include <TinyGPSPlus.h>
#include <SPI.h>
#include <LoRa.h>
#include <Wire.h> 

// === CONFIGURACIÓN T-BEAM ===
#define SCK 5
#define MISO 19
#define MOSI 27
#define SS 18
#define RST 14  // Revisa si tu placa usa 14 o 23, usa el que te funcionó antes
#define DIO0 26
#define BAND 915E6 

HardwareSerial GPS(1);
TinyGPSPlus gps;

unsigned long lastSendTime = 0;
#define INTERVAL 10000 

void setup() {
  Serial.begin(115200);
  
  // Encender GPS (Pin 21 para T-Beam v1.1)
  pinMode(21, OUTPUT);
  digitalWrite(21, HIGH); 
  
  GPS.begin(9600, SERIAL_8N1, 34, 12);

  Serial.println("Iniciando LoRa Sender FULL DATA...");
  SPI.begin(SCK, MISO, MOSI, SS);
  LoRa.setPins(SS, RST, DIO0);
  
  if (!LoRa.begin(BAND)) {
    Serial.println("❌ Falló LoRa!");
    while (1);
  }
  Serial.println("✅ LoRa Listo");
}

void loop() {
  while (GPS.available() > 0) gps.encode(GPS.read());

  if (millis() - lastSendTime > INTERVAL) {
    sendFullData();
    lastSendTime = millis();
  }
}

void sendFullData() {
  // 1. Preparar datos (Si no hay FIX, usamos ceros o datos dummy para probar)
  String lat = String(gps.location.lat(), 6);
  String lng = String(gps.location.lng(), 6);
  
  // Si estamos en interior sin señal, forzamos coordenadas de prueba
  if (!gps.location.isValid()) {
     // lat = "19.432608"; lng = "-99.133209"; // Descomenta para pruebas en casa
  }

  // 2. Construir Timestamp (YYYY-MM-DD HH:MM:SS)
  char timeBuffer[25];
  if (gps.date.isValid() && gps.time.isValid()) {
    sprintf(timeBuffer, "%04d-%02d-%02d %02d:%02d:%02d",
            gps.date.year(), gps.date.month(), gps.date.day(),
            gps.time.hour(), gps.time.minute(), gps.time.second());
  } else {
    strcpy(timeBuffer, "Esperando_GPS_Time");
  }

  // 3. Empaquetar TODOS los datos separados por comas
  // Orden: LAT, LNG, ALT, SAT, HDOP, SPEED, COURSE, TIMESTAMP
  String packet = "";
  packet += lat + ",";
  packet += lng + ",";
  packet += String(gps.altitude.meters()) + ",";
  packet += String(gps.satellites.value()) + ",";
  packet += String(gps.hdop.hdop()) + ",";
  packet += String(gps.speed.kmph()) + ",";
  packet += String(gps.course.deg()) + ",";
  packet += String(timeBuffer);

  Serial.print("📤 Enviando: ");
  Serial.println(packet);

  LoRa.beginPacket();
  LoRa.print(packet);
  LoRa.endPacket();
}