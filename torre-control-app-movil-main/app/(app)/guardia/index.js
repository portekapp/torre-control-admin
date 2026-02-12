import { useAuth } from '@/app/context/AuthContext';
import { auth, db } from '@/app/utils/firebaseClient';
import { useGlobalContext } from '@/app/utils/GlobalContext';
import {
    Box,
    Button,
    ButtonIcon,
    ButtonText,
    Heading,
    HStack,
    Icon,
    Spinner,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { Link, useFocusEffect } from 'expo-router';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import {
    CalendarClock,
    Edit,
    HardHat,
    ListChecks,
    LogOut,
    Mail,
    QrCode,
    UserCheck,
    UserX
} from 'lucide-react-native';
import moment from 'moment';
import React, { useCallback, useState } from 'react';
import { Alert, SafeAreaView, ScrollView } from 'react-native';

// --- PALETA DE COLORES CLARA ---
const COLOR_PRIMARY = '#05261A'; // Azul principal
const COLOR_SECONDARY = '#10B981'; // Verde para acentos
const COLOR_BACKGROUND = '#FFFFFF'; // Fondo blanco
const COLOR_CARD = '#F8FAFC'; // Fondo de tarjetas
const COLOR_TEXT_PRIMARY = '#05261A'; // Texto principal
const COLOR_TEXT_SECONDARY = '#6B7280'; // Texto secundario
const COLOR_BORDER = '#E5E7EB'; // Bordes
const COLOR_SUCCESS = '#10B981'; // Verde para éxitos
const COLOR_WARNING = '#F59E0B'; // Amarillo para advertencias
const COLOR_ERROR = '#EF4444'; // Rojo para errores
const COLOR_INFO = '#3B82F6'; // Azul para información

const StatCard = ({ icon, title, value, color }) => (
    <Box
        bg={COLOR_CARD}
        rounded="$2xl"
        p="$5"
        w="48%"
        mb="$4"
        shadow="1"
        borderWidth={1}
        borderColor={COLOR_BORDER}
    >
        <VStack space="md" alignItems="flex-start">
            <Icon as={icon} size="xl" color={color} />
            <VStack>
                <Heading size="3xl" color={COLOR_TEXT_PRIMARY}>{value}</Heading>
                <Text size="sm" color={COLOR_TEXT_SECONDARY}>{title}</Text>
            </VStack>
        </VStack>
    </Box>
);

export default function GuardiaHome() {
    const { logout, userData } = useAuth();
    const { downUser } = useGlobalContext();
    const [stats, setStats] = useState({ allowed: 0, rejected: 0, pending: 0, expected: 0 });
    const [guardName, setGuardName] = useState('');
    const [loading, setLoading] = useState(true);

    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            const currentUser = auth.currentUser;
            if (!currentUser) return;

            const startOfToday = moment().startOf('day').toDate();
            const endOfToday = moment().endOf('day').toDate();

            const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
            if (userDoc.exists()) {
                setGuardName(userDoc.data().name.split(' ')[0]);
            }

            // 1. Logs de Acceso (Contados por día de registro)
            const accessLogsQuery = query(collection(db, 'accessLogs'), where('timestamp', '>=', startOfToday), where('fraccionamientoId', '==', userData?.fraccionamientoId));
            const accessLogsSnapshot = await getDocs(accessLogsQuery);
            let allowedCount = 0;
            let rejectedCount = 0;
            accessLogsSnapshot.forEach(doc => {
                if (doc.data().action === 'allowed' || doc.data().action === 'colono_entry') allowedCount++;
                if (doc.data().action === 'rejected') rejectedCount++;
            });

            // 2. Visitas Vigentes HOY (CORRECCIÓN CLAVE)
            const expectedVisitsQuery = query(
                collection(db, 'visits'),
                where('status', '==', 'active'),
                where('visitEndDate', '>=', startOfToday)
            );
            const expectedVisitsSnapshot = await getDocs(expectedVisitsQuery);

            // Filtrar en el cliente las que iniciaron hoy o antes
            const expectedCount = expectedVisitsSnapshot.docs.filter(doc => {
                const startDate = doc.data().visitStartDate?.toDate();
                return startDate && startDate <= endOfToday;
            }).length;

            // 3. Solicitudes Pendientes (Visitas pre-registro)
            const pendingRequestsQuery = query(collection(db, 'visits'), where('status', '==', 'pending_approval'));
            const pendingRequestsSnapshot = await getDocs(pendingRequestsQuery);
            const pendingCount = pendingRequestsSnapshot.size;

            setStats({
                allowed: allowedCount,
                rejected: rejectedCount,
                pending: pendingCount,
                expected: expectedCount
            });

        } catch (error) {
            console.error("Error al cargar datos del dashboard:", error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(useCallback(() => { fetchDashboardData(); }, []));

    const handleLogout = async () => {
        try {
            if (downUser) await downUser();
            await logout();
        } catch (error) {
            console.error("Error al cerrar sesión:", error);
            Alert.alert("Error", "No se pudo cerrar la sesión correctamente.");
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: COLOR_BACKGROUND }}>
            <ScrollView contentContainerStyle={{ padding: 20 }}>
                <Box mb="$6" mt="$4">
                    <Text fontSize="$2xl" color={COLOR_TEXT_SECONDARY}>Bienvenido,</Text>
                    <Heading size="3xl" color={COLOR_TEXT_PRIMARY}>{guardName}</Heading>
                </Box>

                {loading ? (
                    <Box flex={1} h="$40" justifyContent="center" alignItems="center">
                        <Spinner size="large" color={COLOR_PRIMARY} />
                    </Box>
                ) : (
                    <HStack flexWrap="wrap" justifyContent="space-between">
                        <StatCard
                            icon={UserCheck}
                            title="Accesos Permitidos"
                            value={stats.allowed}
                            color={COLOR_SUCCESS}
                        />
                        <StatCard
                            icon={UserX}
                            title="Accesos Rechazados"
                            value={stats.rejected}
                            color={COLOR_ERROR}
                        />
                        <StatCard
                            icon={CalendarClock}
                            title="Visitas Vigentes"
                            value={stats.expected}
                            color={COLOR_INFO}
                        />
                        <StatCard
                            icon={Mail}
                            title="Solicitudes Pendientes"
                            value={stats.pending}
                            color={COLOR_WARNING}
                        />
                    </HStack>
                )}

                <VStack space="lg" mt="$6">
                    <Heading size="xl" color={COLOR_TEXT_PRIMARY}>Acciones Rápidas</Heading>

                    <Link href="/guardia/escanear" asChild>
                        <Button
                            size="xl"
                            bg={COLOR_PRIMARY}
                            rounded="$lg"
                            sx={{
                                ':active': {
                                    bg: '#1E40AF'
                                }
                            }}
                        >
                            <ButtonIcon as={QrCode} color={COLOR_BACKGROUND} mr="$3" />
                            <ButtonText color={"#E0F252"} fontWeight="$bold">
                                Escanear QR
                            </ButtonText>
                        </Button>
                    </Link>

                    <Link href="/guardia/registroManual" asChild>
                        <Button
                            size="xl"
                            bg={COLOR_SECONDARY}
                            rounded="$lg"
                            sx={{
                                ':active': {
                                    bg: '#0CA678'
                                }
                            }}
                        >
                            <ButtonIcon as={Edit} color={COLOR_BACKGROUND} mr="$3" />
                            <ButtonText color={COLOR_BACKGROUND} fontWeight="$bold">
                                Registro Manual (Visita)
                            </ButtonText>
                        </Button>
                    </Link>

                    <Link href="/guardia/accesoLibre" asChild>
                        <Button
                            size="xl"
                            bg={COLOR_INFO}
                            rounded="$lg"
                            sx={{
                                ':active': {
                                    bg: '#2563EB'
                                }
                            }}
                        >
                            <ButtonIcon as={HardHat} color={COLOR_BACKGROUND} mr="$3" />
                            <ButtonText color={COLOR_BACKGROUND} fontWeight="$bold">
                                Acceso Libre (Proveedor)
                            </ButtonText>
                        </Button>
                    </Link>
                </VStack>

                <VStack mt="$6" space="md">
                    <Heading size="xl" color={COLOR_TEXT_PRIMARY}>Otras Funciones</Heading>

                    <Link href="/guardia/bitacoraAccesoLibre" asChild>
                        <Button
                            size='xl'
                            variant="outline"
                            borderColor={COLOR_BORDER}
                            rounded="$lg"
                            sx={{
                                ':active': {
                                    bg: COLOR_CARD
                                }
                            }}
                        >
                            <ButtonIcon as={ListChecks} color={COLOR_TEXT_PRIMARY} mr="$3" />
                            <ButtonText color={COLOR_TEXT_PRIMARY}>
                                Ver Bitácora de Accesos Libres
                            </ButtonText>
                        </Button>
                    </Link>

                    <Link href="/guardia/solicitudes-reparto" asChild>
                        <Button
                            size='xl'
                            variant="outline"
                            borderColor={COLOR_BORDER}
                            rounded="$lg"
                            sx={{
                                ':active': {
                                    bg: COLOR_CARD
                                }
                            }}
                        >
                            <ButtonIcon as={Mail} color={COLOR_TEXT_PRIMARY} mr="$3" />
                            <ButtonText color={COLOR_TEXT_PRIMARY}>
                                Solicitudes de Reparto
                            </ButtonText>
                        </Button>
                    </Link>
                </VStack>

                <Button
                    variant="outline"
                    action="negative"
                    onPress={handleLogout}
                    mt="$12"
                    rounded="$lg"
                    size="lg"
                    borderColor={COLOR_ERROR}
                    sx={{
                        ':active': {
                            bg: '#FEE2E2'
                        }
                    }}
                >
                    <ButtonIcon as={LogOut} mr="$2" color={COLOR_ERROR} />
                    <ButtonText color={COLOR_ERROR}>Cerrar Sesión</ButtonText>
                </Button>

            </ScrollView>
        </SafeAreaView>
    );
}