import { useAuth } from '@/app/context/AuthContext';
import { db } from '@/app/utils/firebaseClient';
import { Camera, CameraView } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import { addDoc, collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, where } from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Avatar, AvatarFallbackText, AvatarImage,
    Box, Button, ButtonIcon, ButtonText,
    Divider, Heading, HStack, Icon,
    Pressable, Spinner, Text, VStack
} from '@gluestack-ui/themed';
import { Briefcase, Clock, LogIn, LogOut, QrCode } from 'lucide-react-native';

const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";
const COLOR_TEXT_MUTED = "#6E6E73";

// --- COMPONENTE PARA LA LISTA DE REGISTROS ---
const LogItem = ({ item }) => {
    const isEntry = item.type === 'entry';
    return (
        <Box
            bg="$white"
            rounded="$2xl"
            p="$4"
            mb="$3"
            shadow="1"
            borderLeftWidth={4}
            borderLeftColor={isEntry ? "#27AE60" : "#E74C3C"}
        >
            <HStack justifyContent="space-between" alignItems="center">
                <HStack space="md" alignItems="center" flex={1}>
                    <Box bg={isEntry ? "$green100" : "$red100"} p="$2.5" rounded="$full">
                        <Icon as={isEntry ? LogIn : LogOut} color={isEntry ? "#27AE60" : "#E74C3C"} size="md" />
                    </Box>
                    <VStack>
                        <Heading size="sm" color={COLOR_BASE}>{item.workerName}</Heading>
                        <Text size="xs" color="$coolGray500">
                            {item.timestamp ? new Date(item.timestamp.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                        </Text>
                    </VStack>
                </HStack>

                <Box bg={isEntry ? "$green100" : "$red100"} px="$3" py="$1" rounded="$md">
                    <Text size="xs" fontWeight="bold" color={isEntry ? "#27AE60" : "#E74C3C"}>
                        {isEntry ? 'ENTRADA' : 'SALIDA'}
                    </Text>
                </Box>
            </HStack>
        </Box>
    );
};

// --- MODAL PARA LA CÁMARA DE ESCANEO ---
const ScannerModal = ({ visible, onClose, onBarcodeScanned }) => (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
        <View style={styles.container}>
            <CameraView
                onBarcodeScanned={onBarcodeScanned}
                style={StyleSheet.absoluteFillObject}
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            />
            <View style={styles.overlay}>
                <Box bg="rgba(0,0,0,0.7)" p="$4" rounded="$xl">
                    <Text color="white" fontWeight="bold" textAlign="center">Apunta la cámara al QR del trabajador</Text>
                </Box>
                <View style={styles.scannerFrame} />
                <Button
                    position="absolute"
                    bottom={50}
                    action="secondary"
                    variant="outline"
                    borderColor="white"
                    onPress={onClose}
                >
                    <ButtonText color="white">Cancelar</ButtonText>
                </Button>
            </View>
        </View>
    </Modal>
);

// --- MODAL PARA VERIFICAR AL TRABAJADOR ---
const WorkerDetailModal = ({ visible, workerData, logType, onClose, onRegister, loading }) => {
    if (!workerData) return null;

    const isEntry = logType === 'entry';

    return (
        <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
            <Box flex={1} bg="rgba(0,0,0,0.5)" justifyContent="center" alignItems="center" p="$6">
                <Box bg="$white" w="$full" rounded="$2xl" p="$6" shadow="5">
                    <VStack alignItems="center" space="md">
                        <Avatar bg={COLOR_ACCENT} size="2xl">
                            <AvatarImage source={{ uri: workerData.photoUrl }} alt={workerData.name} />
                            <AvatarFallbackText color={COLOR_BASE}>{workerData.name?.substring(0, 2).toUpperCase()}</AvatarFallbackText>
                        </Avatar>

                        <VStack alignItems="center">
                            <Heading size="xl" color={COLOR_BASE} textAlign="center">{workerData.name}</Heading>
                            <HStack alignItems="center" space="xs" mt="$1">
                                <Icon as={Briefcase} size="xs" color={COLOR_TEXT_MUTED} />
                                <Text size="sm" color={COLOR_TEXT_MUTED}>{workerData.jobTitle || 'Trabajador'}</Text>
                            </HStack>
                        </VStack>

                        <Box bg="$coolGray50" p="$3" rounded="$lg" w="$full" alignItems="center" mt="$2">
                            <HStack space="xs" alignItems="center">
                                <Icon as={Clock} size="xs" color={COLOR_TEXT_MUTED} />
                                <Text size="xs" color={COLOR_TEXT_MUTED}>Horario: {workerData.workSchedule || 'No especificado'}</Text>
                            </HStack>
                        </Box>

                        <Divider my="$4" />

                        <VStack space="md" w="$full">
                            <Button
                                size="xl"
                                bg={isEntry ? "#27AE60" : "#E74C3C"}
                                rounded="$lg"
                                onPress={() => onRegister(logType)}
                                isDisabled={loading}
                            >
                                {loading ? (
                                    <Spinner color="$white" />
                                ) : (
                                    <>
                                        <ButtonIcon as={isEntry ? LogIn : LogOut} mr="$2" color="$white" />
                                        <ButtonText color="$white" fontWeight="bold">
                                            Registrar {isEntry ? 'Entrada' : 'Salida'}
                                        </ButtonText>
                                    </>
                                )}
                            </Button>

                            <Button variant="link" size="sm" onPress={onClose} isDisabled={loading}>
                                <ButtonText color="$coolGray500">Cancelar</ButtonText>
                            </Button>
                        </VStack>
                    </VStack>
                </Box>
            </Box>
        </Modal>
    );
};


export default function RelojChecadorScreen() {
    const { user } = useAuth(); // Usamos el contexto para obtener fraccionamientoId
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(false); // Inicializamos en false para evitar spinner pegado si hay error de user
    const [registering, setRegistering] = useState(false);

    const [isScannerVisible, setIsScannerVisible] = useState(false);
    const [isDetailVisible, setIsDetailVisible] = useState(false);

    const [scannedWorker, setScannedWorker] = useState(null);
    const [nextLogType, setNextLogType] = useState('entry');
    const [hasPermission, setHasPermission] = useState(null);

    // Solicitar permisos de cámara al inicio
    useEffect(() => {
        (async () => {
            const { status } = await Camera.requestCameraPermissionsAsync();
            setHasPermission(status === 'granted');
        })();
    }, []);

    const fetchDailyLogs = async () => {
        if (!user || !user.fraccionamientoId) {
            setLoading(false);
            return;
        }

        setLoading(true);
        try {
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);

            const q = query(
                collection(db, 'workerLogs'),
                where('fraccionamientoId', '==', user.fraccionamientoId), // FILTRO MULTI-TENANT
                where('timestamp', '>=', startOfDay),
                orderBy('timestamp', 'desc')
            );
            const querySnapshot = await getDocs(q);
            setLogs(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (error) {
            console.error("Error fetching logs:", error);
            // Alert.alert("Error", "No se pudieron cargar los registros del día.");
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(useCallback(() => { fetchDailyLogs(); }, [user]));

    const handleBarcodeScanned = async ({ data: scannedUserId }) => {
        setIsScannerVisible(false);
        setLoading(true);

        try {
            // 1. Buscar al trabajador
            const workerRef = doc(db, 'users', scannedUserId);
            const workerSnap = await getDoc(workerRef);

            if (!workerSnap.exists() || workerSnap.data().role !== 'trabajador') {
                Alert.alert("QR Inválido", "Este código QR no corresponde a un trabajador registrado.");
                return;
            }

            const workerData = { id: workerSnap.id, ...workerSnap.data() };
            setScannedWorker(workerData);

            // 2. Determinar si es entrada o salida (Último registro del día)
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);

            const logQuery = query(
                collection(db, 'workerLogs'),
                where('userId', '==', scannedUserId),
                where('timestamp', '>=', startOfDay),
                orderBy('timestamp', 'desc'),
                limit(1)
            );
            const lastLogSnapshot = await getDocs(logQuery);

            if (lastLogSnapshot.empty || lastLogSnapshot.docs[0].data().type === 'exit') {
                setNextLogType('entry');
            } else {
                setNextLogType('exit');
            }

            setIsDetailVisible(true);
        } catch (error) {
            console.error(error);
            Alert.alert("Error", "No se pudo verificar la información del trabajador.");
        } finally {
            setLoading(false);
        }
    };

    const registerLog = async (logType) => {
        if (!scannedWorker || !user) return;

        setRegistering(true);
        try {
            await addDoc(collection(db, 'workerLogs'), {
                userId: scannedWorker.id,
                workerName: scannedWorker.name,
                guardId: user.uid,
                fraccionamientoId: user.fraccionamientoId, // GUARDAR FRACCIONAMIENTO
                timestamp: serverTimestamp(),
                type: logType,
            });

            setIsDetailVisible(false);
            Alert.alert("Registro Exitoso", `Se ha registrado la ${logType === 'entry' ? 'entrada' : 'salida'} de ${scannedWorker.name}.`);
            fetchDailyLogs();

        } catch (error) {
            console.error("Error registering log:", error);
            Alert.alert("Error", "No se pudo guardar el registro.");
        } finally {
            setRegistering(false);
            setScannedWorker(null);
        }
    };

    const handleScanPress = () => {
        if (!hasPermission) {
            Alert.alert("Permiso requerido", "Se necesita acceso a la cámara para escanear.");
            return;
        }
        setIsScannerVisible(true);
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <Box p="$6" pb="$4">
                <Heading size="3xl" color={COLOR_BASE}>Reloj Checador</Heading>
                <Text color="$coolGray500">Registro de asistencia de personal.</Text>
            </Box>

            <Box px="$6" mb="$6">
                <Pressable onPress={handleScanPress}>
                    <Box
                        bg={COLOR_BASE}
                        rounded="$2xl"
                        p="$6"
                        alignItems="center"
                        justifyContent="center"
                        shadow="3"
                        sx={{ ":active": { opacity: 0.9 } }}
                    >
                        <Box bg="rgba(224, 242, 82, 0.2)" p="$4" rounded="$full" mb="$3">
                            <Icon as={QrCode} size="xl" color={COLOR_ACCENT} />
                        </Box>
                        <Heading size="lg" color={COLOR_ACCENT}>Escanear Trabajador</Heading>
                        <Text color="$coolGray300" size="sm" textAlign="center" mt="$1">
                            Toca aquí para leer el código QR de entrada o salida.
                        </Text>
                    </Box>
                </Pressable>
            </Box>

            <Box flex={1} bg="$white" borderTopLeftRadius="$3xl" borderTopRightRadius="$3xl" px="$6" pt="$6">
                <Heading size="md" color="$coolGray800" mb="$4">Registros de Hoy</Heading>

                {loading && logs.length === 0 ? (
                    <Box flex={1} justifyContent="center" alignItems="center">
                        <Spinner size="large" color={COLOR_BASE} />
                    </Box>
                ) : (
                    <FlatList
                        data={logs}
                        keyExtractor={item => item.id}
                        renderItem={({ item }) => <LogItem item={item} />}
                        ListEmptyComponent={
                            <Box alignItems="center" mt="$10">
                                <Icon as={Clock} size="xl" color="$coolGray300" />
                                <Text color="$coolGray400" mt="$4">No hay actividad registrada hoy.</Text>
                            </Box>
                        }
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingBottom: 20 }}
                    />
                )}
            </Box>

            <ScannerModal
                visible={isScannerVisible}
                onClose={() => setIsScannerVisible(false)}
                onBarcodeScanned={handleBarcodeScanned}
            />

            <WorkerDetailModal
                visible={isDetailVisible}
                workerData={scannedWorker}
                logType={nextLogType}
                onClose={() => setIsDetailVisible(false)}
                onRegister={registerLog}
                loading={registering}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: 'black' },
    overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
    scannerFrame: { width: 250, height: 250, borderWidth: 2, borderColor: COLOR_ACCENT, borderRadius: 20, marginTop: 20 },
});