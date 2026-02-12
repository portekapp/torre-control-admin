import { Box, Icon, Pressable } from '@gluestack-ui/themed';
import { router, Tabs } from 'expo-router';
// --- 1. IMPORTAR LOS ICONOS DE LUCIDE-REACT-NATIVE ---
import { BellRing, LayoutGrid, QrCode, UserCircle, Users } from 'lucide-react-native';

// --- Paleta de Colores ---
const COLOR_BASE = '#05261A';
const COLOR_ACCENT = '#E0F252';
const INACTIVE_COLOR = '#737373';
const BACKGROUND_COLOR = '#FFFFFF';
const BORDER_COLOR = '#F0F0F0';

// --- El Botón de QR Personalizado ---
const QrTabButton = ({ children, onPress }) => (
    <Box
        position="absolute"
        bottom={15} // Sube el botón
        alignSelf="center"
        bg="$white"
        w={70}
        h={70}
        rounded="$full"
        shadow="4"
        justifyContent="center"
        alignItems="center"
    >
        <Pressable
            onPress={onPress}
            rounded="$full"
            w={60}
            h={60}
            bg={COLOR_BASE}
            justifyContent="center"
            alignItems="center"
            sx={{ ":active": { bg: "$coolGray800" } }}
        >
            <Icon as={QrCode} color={COLOR_ACCENT} size="xl" />
        </Pressable>
    </Box>
);

export default function ColonoLayout() {
    return (
        <Tabs screenOptions={{
            tabBarActiveTintColor: '#062d22', // Color negro para el ícono activo
            tabBarInactiveTintColor: '#9E9E9E', // Un gris sutil para los inactivos
            headerShown: false,
            tabBarStyle: {
                backgroundColor: 'white',
                borderTopWidth: 1,
                borderTopColor: 'black',
                paddingTop: 5,
            },
            tabBarLabelStyle: {
                fontSize: 12,
                fontWeight: '500',
            }
        }}
            initialRouteName="solicitudes" // Pantalla inicial
        >
            {/* --- PESTAÑAS VISIBLES CON NUEVOS ICONOS --- */}
            <Tabs.Screen
                name="visitas"
                options={{
                    title: 'Visitas',
                    tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
                }}
            />
            <Tabs.Screen
                name="solicitudes"
                options={{
                    title: 'Solicitudes',
                    tabBarIcon: ({ color, size }) => <BellRing color={color} size={size} />,
                }}
            />

            <Tabs.Screen
                name="mi-qr" // Apunta al archivo mi-qr.js
                options={{
                    title: '', // Sin título
                    tabBarButton: (props) => (
                        <QrTabButton
                            {...props}
                            onPress={() => router.push('/colono/mi-qr')}
                        />
                    ),
                }}
            />
            <Tabs.Screen
                name="amenidades"
                options={{
                    title: 'Amenidades',
                    tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} />,
                }}
            />
            <Tabs.Screen
                name="perfil"
                options={{
                    title: 'Mi Perfil',
                    tabBarIcon: ({ color, size }) => <UserCircle color={color} size={size} />,
                }}
            />

            {/* --- PANTALLAS OCULTAS DE LA BARRA DE NAVEGACIÓN (Sin cambios) --- */}
            <Tabs.Screen name="avisos" options={{ href: null, headerShown: true, title: 'Avisos' }} />
            <Tabs.Screen name="editar-perfil" options={{ href: null, headerShown: true, title: 'Editar Perfil' }} />
            <Tabs.Screen
                name="registrarVisita"
                options={{
                    href: null,
                    headerShown: true,
                    title: 'Registrar Nueva Visita',
                }}
            />
            <Tabs.Screen
                name="index"
                options={{
                    href: null,
                    headerShown: true,
                    title: 'Index',
                }}
            />
            <Tabs.Screen
                name="buzon"
                options={{
                    href: null,
                    headerShown: true,
                    title: 'Buzón de Propuestas',
                }}
            />
            <Tabs.Screen name="mis-reservas" options={{ href: null, headerShown: true, title: 'Mis Reservas' }} />

            <Tabs.Screen
                name="sanciones"
                options={{ href: null, headerShown: false, title: 'Mis Sanciones' }}
            />
            <Tabs.Screen
                name="avisoOportuno"
                options={{ href: null, headerShown: false, title: 'Aviso Oportuno' }}
            />

            <Tabs.Screen
                name="solicitudes-reparto"
                options={{ href: null, headerShown: false, title: 'Reparto' }}
            />
            <Tabs.Screen
                name="crearAviso"
                options={{ href: null, headerShown: false, title: 'Crear Aviso' }}
            />
            <Tabs.Screen
                name="mis-propiedades"
                options={{ href: null, headerShown: false, title: 'Mis Propiedades' }}
            />
        </Tabs>
    );
}