// app/(app)/guardia/_layout.js
import { FontAwesome5 } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

export default function GuardiaLayout() {
    return (
        <Tabs screenOptions={{
            tabBarActiveTintColor: '#8DA600',
            headerShown: false,
        }}>
            {/* PANTALLA PRINCIPAL - INDEX (ahora visible como Panel) */}
            <Tabs.Screen
                name="index" // Archivo: index.js
                options={{
                    title: 'Panel',
                    tabBarIcon: ({ color }) => <FontAwesome5 name="home" size={24} color={color} />,
                }}
            />

            <Tabs.Screen
                name="escanear" // Archivo: escanear.js
                options={{
                    title: 'Escanear QR',
                    tabBarIcon: ({ color }) => <FontAwesome5 name="qrcode" size={24} color={color} />,
                }}
            />
            <Tabs.Screen
                name="registroManual" // Archivo: registroManual.js
                options={{
                    title: 'Registro Manual',
                    tabBarIcon: ({ color }) => <FontAwesome5 name="edit" size={24} color={color} />,
                }}
            />

            <Tabs.Screen
                name="bitacora" // Archivo: bitacora.js
                options={{
                    title: 'Bitácora',
                    tabBarIcon: ({ color }) => <FontAwesome5 name="clipboard-list" size={24} color={color} />,
                }}
            />

            <Tabs.Screen
                name="relojChecador" // Archivo: relojChecador.js
                options={{
                    title: 'Reloj Checador',
                    tabBarIcon: ({ color }) => <FontAwesome5 name="user-clock" size={24} color={color} />,
                }}
            />

            {/* PANTALLA DE SOLICITUDES REPARTO (ahora visible) */}
            <Tabs.Screen
                name="solicitudes-reparto"
                options={{
                    title: 'Reparto',
                    tabBarIcon: ({ color }) => <FontAwesome5 name="truck" size={24} color={color} />,
                }}
            />

            {/* --- PANTALLAS OCULTAS DE LA BARRA DE NAVEGACIÓN --- */}
            <Tabs.Screen
                name="accesoLibre"
                options={{
                    href: null,
                    headerShown: true,
                    title: 'Registrar Acceso Libre',
                    headerStyle: { backgroundColor: '#f0f2f5' },
                    headerTintColor: '#05261A',
                }}
            />

            <Tabs.Screen
                name="bitacoraAccesoLibre"
                options={{
                    href: null,
                    headerShown: true,
                    title: 'Bitácora de Accesos Libres',
                    headerStyle: { backgroundColor: '#f0f2f5' },
                    headerTintColor: '#05261A',
                }}
            />
        </Tabs>
    );
}