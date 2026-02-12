import { db } from '@/app/utils/firebaseClient';
import { useFocusEffect } from 'expo-router';
import { collection, doc, getDoc, getDocs, orderBy, query, where } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useState } from 'react';
import { FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import { useAuth } from '@/app/context/AuthContext';
import {
    Box,
    Divider,
    Heading, HStack, Icon, Image,
    Spinner, Text, VStack
} from '@gluestack-ui/themed';
import {
    Building,
    Car,
    CheckCircle,
    Clock,
    LogOut,
    MapPin,
    ShieldAlert,
    XCircle
} from 'lucide-react-native';

moment.locale('es');

const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";
const COLOR_TEXT_MUTED = "#6E6E73";

// --- COMPONENTE DE TARJETA DE BITÁCORA ---
const LogItem = ({ item }) => {
    // Determinar estilo según la acción
    let statusConfig = {
        color: '$coolGray500',
        bg: '$coolGray100',
        icon: Clock,
        text: 'Desconocido'
    };

    if (item.action === 'allowed' || item.action === 'colono_entry') {
        statusConfig = { color: '#27AE60', bg: '$green100', icon: CheckCircle, text: 'ACCESO' };
    } else if (item.action === 'rejected') {
        statusConfig = { color: '#E74C3C', bg: '$red100', icon: XCircle, text: 'RECHAZADO' };
    } else if (item.action === 'exit' || item.action === 'colono_exit') {
        statusConfig = { color: '#2980B9', bg: '$blue100', icon: LogOut, text: 'SALIDA' };
    }

    return (
        <Box
            bg="$white"
            rounded="$2xl"
            p="$4"
            mb="$4"
            mx="$4"
            shadow="1"
            borderLeftWidth={4}
            borderLeftColor={statusConfig.color}
        >
            <HStack justifyContent="space-between" alignItems="start" mb="$2">
                <HStack space="md" alignItems="center" flex={1}>
                    {/* Icono Principal */}
                    <Box bg={statusConfig.bg} p="$2.5" rounded="$full">
                        <Icon as={statusConfig.icon} color={statusConfig.color} size="md" />
                    </Box>

                    <VStack flex={1}>
                        <Heading size="md" color={COLOR_BASE} numberOfLines={1}>
                            {item.visitorName || 'Usuario Desconocido'}
                        </Heading>
                        <Text size="xs" color={COLOR_TEXT_MUTED} fontWeight="bold">
                            {item.action === 'colono_entry' || item.action === 'colono_exit' ? 'Colono' : 'Visita'}
                        </Text>
                    </VStack>
                </HStack>

                {/* Hora */}
                <VStack alignItems="flex-end">
                    <Text size="sm" fontWeight="bold" color={COLOR_BASE}>
                        {item.timestamp ? moment(item.timestamp.toDate()).format('h:mm A') : '--:--'}
                    </Text>
                    <Text size="xs" color={COLOR_TEXT_MUTED}>
                        {item.timestamp ? moment(item.timestamp.toDate()).format('D MMM') : ''}
                    </Text>
                </VStack>
            </HStack>

            <Divider my="$2" bg="$coolGray100" />

            {/* Detalles de Destino */}
            <VStack space="sm">
                <HStack space="md" alignItems="center">
                    <Icon as={MapPin} size="xs" color={COLOR_TEXT_MUTED} />
                    <Text size="sm" color="$coolGray700" flex={1}>
                        <Text fontWeight="bold">Destino: </Text>
                        {item.propertyAddress || 'No especificado'}
                    </Text>
                </HStack>

                {/* Nombre del Fraccionamiento (Si existe y es diferente al principal) */}
                {item.fraccionamientoName && (
                    <HStack space="md" alignItems="center">
                        <Icon as={Building} size="xs" color={COLOR_TEXT_MUTED} />
                        <Text size="sm" color="$coolGray700" flex={1}>
                            <Text fontWeight="bold">Fraccionamiento: </Text>
                            {item.fraccionamientoName}
                        </Text>
                    </HStack>
                )}

                {/* Motivo de Rechazo (Si aplica) */}
                {item.rejectionReason && (
                    <Box bg="$red50" p="$2" rounded="$md" mt="$1">
                        <HStack space="sm" alignItems="center">
                            <Icon as={ShieldAlert} size="xs" color="#E74C3C" />
                            <Text size="xs" color="#E74C3C" fontWeight="bold">
                                Motivo: {item.rejectionReason}
                            </Text>
                        </HStack>
                    </Box>
                )}
            </VStack>

            {/* Foto del Vehículo (Si existe) */}
            {item.vehiclePhotoUrl && (
                <Box mt="$3" rounded="$lg" overflow="hidden" height={120} w="$full">
                    <Image
                        source={{ uri: item.vehiclePhotoUrl }}
                        alt="Foto Vehículo"
                        style={{ width: '100%', height: '100%' }}
                        resizeMode="cover"
                    />
                    <Box position="absolute" bottom={0} left={0} right={0} bg="rgba(0,0,0,0.6)" p="$1" px="$3">
                        <HStack space="xs" alignItems="center">
                            <Icon as={Car} size="xs" color="$white" />
                            <Text color="$white" size="xs" fontWeight="bold">Registro de Entrada</Text>
                        </HStack>
                    </Box>
                </Box>
            )}
        </Box>
    );
};

export default function BitacoraScreen() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const { userData } = useAuth();


    // --- FUNCIÓN PARA OBTENER EL NOMBRE DEL FRACCIONAMIENTO ---
    // Usamos una caché simple para no saturar lecturas si muchos van al mismo lugar
    const fraccionamientoCache = {};

    const getFraccionamientoName = async (fraccionamientoId) => {
        if (!fraccionamientoId) return null;
        if (fraccionamientoCache[fraccionamientoId]) return fraccionamientoCache[fraccionamientoId];

        try {
            const docRef = doc(db, 'fraccionamientos', fraccionamientoId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const name = docSnap.data().name;
                fraccionamientoCache[fraccionamientoId] = name;
                return name;
            }
        } catch (e) {
            console.error("Error fetching fraccionamiento name", e);
        }
        return null;
    };

    const fetchLogs = async () => {
        try {
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);

            const q = query(
                collection(db, 'accessLogs'),
                where('fraccionamientoId', '==', userData.fraccionamientoId),
                where('timestamp', '>=', startOfDay),
                orderBy('timestamp', 'desc')
            );

            const [querySnapshot, fraccName] = await Promise.all([
                getDocs(q),
                getFraccionamientoName(userData.fraccionamientoId)
            ]);

            const logs = querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                fraccionamientoName: fraccName
            }));

            setLogs(logs);
        } catch (error) {
            console.error("Error al obtener bitácora:", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };


    useFocusEffect(useCallback(() => {
        setLoading(true);
        fetchLogs();
    }, []));

    const onRefresh = () => {
        setRefreshing(true);
        fetchLogs();
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <Box p="$6" pb="$2">
                <Heading size="3xl" color={COLOR_BASE}>Bitácora de Accesos</Heading>
                <Text color="$coolGray500">Historial de movimientos del día.</Text>
            </Box>

            {loading && !refreshing ? (
                <Box flex={1} justifyContent="center" alignItems="center">
                    <Spinner size="large" color={COLOR_ACCENT} />
                </Box>
            ) : (
                <FlatList
                    data={logs}
                    renderItem={({ item }) => <LogItem item={item} />}
                    keyExtractor={item => item.id}
                    ListEmptyComponent={
                        <Box bg="$white" rounded="$2xl" p="$8" m="$4" alignItems="center" mt="$10">
                            <Icon as={Clock} size="xl" color="$coolGray300" />
                            <Heading size="md" mt="$4" color="$coolGray400">Sin Movimientos</Heading>
                            <Text textAlign="center" mt="$2" color="$coolGray400">
                                No hay registros de acceso para el día de hoy.
                            </Text>
                        </Box>
                    }
                    contentContainerStyle={{ paddingBottom: 20 }}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLOR_BASE} />
                    }
                />
            )}
        </SafeAreaView>
    );
}