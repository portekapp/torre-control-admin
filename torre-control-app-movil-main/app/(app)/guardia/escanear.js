import { auth, db, storage } from '@/app/utils/firebaseClient';
import { useIsFocused } from '@react-navigation/native';
import { Camera, CameraView } from 'expo-camera';
import * as Linking from 'expo-linking';
import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import moment from 'moment';
import 'moment/locale/es';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Button, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import { useAuth } from '@/app/context/AuthContext';
import { getFraccionamientoNameById } from '@/app/utils/fraccionamientoUtils';
import {
    Avatar,
    AvatarFallbackText,
    AvatarImage,
    Box,
    ButtonIcon,
    ButtonText,
    Divider,
    Button as GlueButton,
    Heading,
    HStack,
    Icon,
    Pressable,
    Spinner,
    VStack
} from '@gluestack-ui/themed';
import { router } from 'expo-router';
import { AlertOctagon, Camera as CameraIcon, Car, Clock, LogIn, LogOut, MessageSquare, Phone, Repeat, ShieldAlert, X } from 'lucide-react-native';

moment.locale('es');
// 0=Domingo, 1=Lunes, ..., 6=Sábado (coincide con moment().day())
const DAYS_OF_WEEK = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";

// --- MODAL DE VERIFICACIÓN DE VISITA (REDISEÑADO CON NUEVA LÓGICA) ---
const VisitScanModal = ({
    visible, visitData, sanctions, scheduleWarning, scanType, // scanType es 'entry' o 'exit'
    onClose, onAllowEntryPress, onAllowExitPress, onRejectPress, onCallColono, fName
}) => {
    if (!visitData) return null;

    const hasSanctions = sanctions && sanctions.length > 0;
    const isOutsideSchedule = scheduleWarning !== null;
    const isRecurring = visitData.isRecurring;
    const schedule = visitData.recurringSchedule;

    return (
        <Modal transparent={true} visible={visible} onRequestClose={onClose} animationType="fade">
            <Box flex={1} bg="rgba(0, 0, 0, 0.7)" justifyContent="center" alignItems="center" px="$4">
                <Box bg="$white" rounded="$2xl" p="$6" w="$full" maxHeight="90%">
                    <Pressable position="absolute" top="$4" right="$4" onPress={onClose} p="$2" zIndex={10}>
                        <Icon as={X} color="$coolGray400" />
                    </Pressable>

                    <ScrollView showsVerticalScrollIndicator={false}>
                        <Heading size="xl" textAlign="center" mb="$4" color={COLOR_BASE}>
                            {scanType === 'entry' ? 'Verificar Entrada' : 'Registrar Salida'}
                        </Heading>

                        {visitData.visitorPhotoUrl && (
                            <VStack alignItems="center" mb="$4">
                                <Avatar bg={COLOR_ACCENT} size="2xl">
                                    <AvatarImage source={{ uri: visitData.visitorPhotoUrl }} alt={visitData.visitorName} />
                                </Avatar>
                            </VStack>
                        )}

                        {isOutsideSchedule && (
                            <Box bg="$red100" p="$3" rounded="$lg" mb="$4"><HStack space="md" alignItems="center"><Icon as={AlertOctagon} color="$red600" size="xl" /><VStack flex={1}><Heading size="sm" color="$red700">¡FUERA DE HORARIO!</Heading><Text size="sm" color="$red600">{scheduleWarning}</Text></VStack></HStack></Box>
                        )}
                        {hasSanctions && !isOutsideSchedule && (
                            <Box bg="$yellow100" p="$3" rounded="$lg" mb="$4"><HStack space="md" alignItems="center"><Icon as={ShieldAlert} color="$yellow600" size="xl" /><VStack flex={1}><Heading size="sm" color="$yellow700">¡Atención! Sanciones</Heading>{sanctions.map((sanc, index) => (<Text key={index} size="sm" color="$yellow600">- {sanc.reason}</Text>))}</VStack></HStack></Box>
                        )}
                        {visitData.colonoComment && (
                            <Box bg="$blue100" p="$3" rounded="$lg" mb="$4"><HStack space="md" alignItems="center"><Icon as={MessageSquare} color="$blue600" size="xl" /><VStack flex={1}><Heading size="sm" color="$blue700">Comentario del Colono</Heading><Text size="sm" color="$blue600">{visitData.colonoComment}</Text></VStack></HStack></Box>
                        )}

                        <VStack space="md">
                            <Box><Text size="sm" color="$coolGray400">Visitante</Text><Text size="lg" fontWeight="$bold" color={COLOR_BASE}>{visitData.visitorName}</Text></Box>
                            <Box><Text size="sm" color="$coolGray400">Dirección a Visitar</Text><Text size="lg" fontWeight="$bold" color={COLOR_BASE}>{visitData.propertyAddress} de {fName}</Text></Box>
                        </VStack>

                        {isRecurring && (
                            <>
                                <Divider my="$4" />
                                <VStack space="md">
                                    <HStack alignItems="center">
                                        <Icon as={Repeat} color={COLOR_BASE} mr="$2" size="sm" />
                                        <Heading size="sm" color={COLOR_BASE}>VISITA RECURRENTE</Heading>
                                    </HStack>
                                    {visitData.freeAccess ? (
                                        <Box bg={COLOR_ACCENT} p="$2" rounded="$md">
                                            <Text color={COLOR_BASE} fontWeight="$bold" textAlign="center">Acceso Libre 24/7</Text>
                                        </Box>
                                    ) : schedule ? (
                                        <>
                                            <Box>
                                                <Text size="sm" color="$coolGray400">Días Permitidos</Text>
                                                <HStack space="sm" mt="$1">
                                                    {DAYS_OF_WEEK.map((day, index) => (
                                                        <Box
                                                            key={index}
                                                            px="$2"
                                                            py="$1"
                                                            rounded="$md"
                                                            bg={schedule.days.includes(index) ? COLOR_ACCENT : '$coolGray100'}
                                                        >
                                                            <Text fontWeight={schedule.days.includes(index) ? 'bold' : 'normal'} color={schedule.days.includes(index) ? COLOR_BASE : '$coolGray400'}>
                                                                {day}
                                                            </Text>
                                                        </Box>
                                                    ))}
                                                </HStack>
                                            </Box>
                                            <Box>
                                                <Text size="sm" color="$coolGray400">Horario Permitido</Text>
                                                <HStack alignItems="center" space="sm"><Icon as={Clock} size="xs" color="$coolGray500" /><Text size="md" fontWeight="$medium">{schedule.startTime} - {schedule.endTime}</Text></HStack>
                                            </Box>
                                        </>
                                    ) : null}
                                </VStack>
                            </>
                        )}

                        <VStack space="md" mt="$6">
                            {scanType === 'entry' ? (
                                <GlueButton bg={COLOR_BASE} rounded="$lg" size="lg" onPress={onAllowEntryPress} disabled={isOutsideSchedule}>
                                    <ButtonIcon as={LogIn} mr="$2" color={COLOR_ACCENT} />
                                    <ButtonText color={COLOR_ACCENT}>Permitir Entrada</ButtonText>
                                </GlueButton>
                            ) : (
                                <>
                                    {isRecurring ? (
                                        <>
                                            <GlueButton bg={COLOR_BASE} rounded="$lg" size="lg" onPress={() => onAllowExitPress(false)}>
                                                <ButtonIcon as={LogOut} mr="$2" color={COLOR_ACCENT} />
                                                <ButtonText color={COLOR_ACCENT}>Salida Temporal</ButtonText>
                                            </GlueButton>
                                            <GlueButton action="negative" variant="solid" rounded="$lg" size="lg" onPress={() => onAllowExitPress(true)}>
                                                <ButtonIcon as={X} mr="$2" />
                                                <ButtonText>Salida FINAL</ButtonText>
                                            </GlueButton>
                                        </>
                                    ) : (
                                        <GlueButton bg={COLOR_BASE} rounded="$lg" size="lg" onPress={() => onAllowExitPress(true)}>
                                            <ButtonIcon as={LogOut} mr="$2" color={COLOR_ACCENT} />
                                            <ButtonText color={COLOR_ACCENT}>Registrar Salida (Final)</ButtonText>
                                        </GlueButton>
                                    )}
                                </>
                            )}

                            <GlueButton variant="outline" action="secondary" rounded="$lg" size="lg" onPress={onCallColono} borderColor={COLOR_BASE}>
                                <ButtonIcon as={Phone} mr="$2" color={COLOR_BASE} />
                                <ButtonText color={COLOR_BASE}>Llamar a Colono</ButtonText>
                            </GlueButton>
                            {scanType === 'entry' && (
                                <GlueButton variant="link" action="negative" size="sm" onPress={onRejectPress} mt="$2">
                                    <ButtonText>Rechazar Acceso</ButtonText>
                                </GlueButton>
                            )}
                        </VStack>
                    </ScrollView>
                </Box>
            </Box>
        </Modal>
    );
};

// --- MODAL PARA VERIFICACIÓN DE COLONO (CON LÓGICA DE TRACK) ---
const ColonoScanModal = ({ visible, colonoData, vehicles, sanctions, onClose, onAllowAccess }) => {
    if (!colonoData) return null;
    const hasSanctions = sanctions && sanctions.length > 0;

    const scanType = colonoData.track === 'in' ? 'exit' : 'entry';

    return (
        <Modal transparent={true} visible={visible} onRequestClose={onClose} animationType="fade">
            <Box flex={1} bg="rgba(0, 0, 0, 0.7)" justifyContent="center" alignItems="center" px="$4">
                <Box bg="$white" rounded="$2xl" p="$6" w="$full" maxHeight="90%">
                    <Pressable position="absolute" top="$4" right="$4" onPress={onClose} p="$2" zIndex={10}><Icon as={X} color="$coolGray400" /></Pressable>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <VStack alignItems="center">
                            <Avatar bg={COLOR_ACCENT} size="2xl" mb="$4">
                                <AvatarImage source={{ uri: colonoData.photoUrl }} alt={colonoData.name} />
                                <AvatarFallbackText color={COLOR_BASE}>{colonoData.name?.substring(0, 2).toUpperCase()}</AvatarFallbackText>
                            </Avatar>
                            <Heading size="xl" textAlign="center">{colonoData.name}</Heading>
                            <Text size="lg" color="$coolGray500">Colono</Text>
                        </VStack>

                        {hasSanctions && (
                            <Box bg="$yellow100" p="$3" rounded="$lg" my="$4">
                                <HStack space="md" alignItems="center"><Icon as={ShieldAlert} color="$yellow600" size="xl" /><VStack flex={1}><Heading size="sm" color="$yellow700">¡Atención! Sanciones Pendientes</Heading>{sanctions.map((sanc, index) => (<Text key={index} size="sm" color="$yellow600">- {sanc.reason}</Text>))}</VStack></HStack>
                            </Box>
                        )}

                        <VStack space="md" mt="$6">
                            <Heading size="md" color={COLOR_BASE}>Vehículos Registrados</Heading>
                            {vehicles.length > 0 ? vehicles.map((vehicle, index) => (
                                <Box key={index} bg="$coolGray50" p="$3" rounded="$lg"><HStack alignItems="center" space="md"><Icon as={Car} size="lg" color="$coolGray700" /><VStack><Text fontWeight="$bold" fontSize="$md">{vehicle.plates || "Sin Placa"}</Text><Text color="$coolGray600">{vehicle.model || "Sin Modelo"}</Text></VStack></HStack></Box>
                            )) : <Text color="$coolGray500">No hay vehículos registrados.</Text>}
                        </VStack>

                        <VStack space="md" mt="$6">
                            {scanType === 'entry' ? (
                                <GlueButton bg={COLOR_BASE} rounded="$lg" size="lg" onPress={() => onAllowAccess(false)}>
                                    <ButtonIcon as={LogIn} mr="$2" color={COLOR_ACCENT} />
                                    <ButtonText color={COLOR_ACCENT}>Registrar Entrada</ButtonText>
                                </GlueButton>
                            ) : (
                                <GlueButton bg={COLOR_BASE} rounded="$lg" size="lg" onPress={() => onAllowAccess(true)}>
                                    <ButtonIcon as={LogOut} mr="$2" color={COLOR_ACCENT} />
                                    <ButtonText color={COLOR_ACCENT}>Registrar Salida</ButtonText>
                                </GlueButton>
                            )}
                            <GlueButton variant="link" action="secondary" size="sm" onPress={onClose} mt="$2"><ButtonText>Cancelar</ButtonText></GlueButton>
                        </VStack>
                    </ScrollView>
                </Box>
            </Box>
        </Modal>
    );
};

// --- MODAL DE CÁMARA (CON LÓGICA DE CARGA INTERNA) ---
const CameraModal = ({ visible, onClose, onPictureTaken }) => {
    const cameraRef = useRef(null);
    const [isTakingPicture, setIsTakingPicture] = useState(false);

    const takePicture = async () => {
        if (cameraRef.current && !isTakingPicture) {
            setIsTakingPicture(true);
            try {
                const photo = await cameraRef.current.takePictureAsync({ quality: 0.5, skipProcessing: true });
                onPictureTaken(photo.uri);
                setIsTakingPicture(false);
            } catch (error) {
                console.error("Error al tomar foto:", error);
                Alert.alert("Error", "No se pudo tomar la foto.");
                setIsTakingPicture(false);
            }
        }
    };

    return (
        <Modal visible={visible} animationType="slide">
            <View style={{ flex: 1, backgroundColor: 'black' }}>
                <CameraView style={{ flex: 1 }} facing="back" ref={cameraRef} />
                <TouchableOpacity style={styles.cameraButton} onPress={takePicture} disabled={isTakingPicture}>
                    {isTakingPicture ? <ActivityIndicator size="large" color="white" /> : <CameraIcon size={30} color="white" />}
                </TouchableOpacity>
                <TouchableOpacity style={styles.cameraCloseButton} onPress={onClose}>
                    <Text style={{ color: 'white', fontSize: 18 }}>Cancelar</Text>
                </TouchableOpacity>
            </View>
        </Modal>
    );
};


export default function EscanearScreen() {
    const isFocused = useIsFocused();

    const [hasPermission, setHasPermission] = useState(null);
    const { userData } = useAuth();
    const [scanned, setScanned] = useState(false);
    const [scannedDataType, setScannedDataType] = useState(null);
    const [visitData, setVisitData] = useState(null);
    const [colonoData, setColonoData] = useState(null);
    const [colonoVehicles, setColonoVehicles] = useState([]);
    const [propertySanctions, setPropertySanctions] = useState([]);
    const [scheduleWarning, setScheduleWarning] = useState(null);
    const [scanType, setScanType] = useState('entry');
    const [isResultModalVisible, setIsResultModalVisible] = useState(false);
    const [isColonoModalVisible, setIsColonoModalVisible] = useState(false);
    const [isCameraModalVisible, setIsCameraModalVisible] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [loading, setLoading] = useState(false);
    const [fraccionamientoName, setFraccionamientoName] = useState("")

    useEffect(() => {


        const getCameraPermissions = async () => {
            const { status } = await Camera.requestCameraPermissionsAsync();
            setHasPermission(status === 'granted');
            const nombreF = await getFraccionamientoNameById(userData?.fraccionamientoId);
            setFraccionamientoName(nombreF)
        };


        getCameraPermissions();
    }, []);

    const uploadImageAsync = async (uri) => {
        return new Promise(async (resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.onload = function () {
                const blob = xhr.response;
                const fileExtension = uri.split('.').pop();
                const filename = `vehicle_${Date.now()}_${visitData.id}.${fileExtension}`;
                const storageRef = ref(storage, `vehicle_photos/${filename}`);
                const uploadTask = uploadBytesResumable(storageRef, blob);
                uploadTask.on('state_changed',
                    (snapshot) => setUploadProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 100),
                    (error) => reject(new Error("No se pudo subir la imagen.")),
                    async () => {
                        try {
                            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                            resolve(downloadURL);
                        } catch (error) { reject(new Error("No se pudo obtener la URL de descarga.")); }
                    }
                );
            };
            xhr.onerror = function () { reject(new TypeError("Fallo en la solicitud de red al crear el blob.")); };
            xhr.responseType = 'blob';
            xhr.open('GET', uri, true);
            xhr.send(null);
        });
    };

    const handleBarCodeScanned = async ({ data: qrContent }) => {
        setScanned(true);
        try {
            const visitQuery = query(collection(db, 'visits'), where('qrId', '==', qrContent));
            const visitSnapshot = await getDocs(visitQuery);
            if (!visitSnapshot.empty) {
                await processVisitQR(visitSnapshot.docs[0]);
                return;
            }

            const userDoc = await getDoc(doc(db, 'users', qrContent));
            if (userDoc.exists() && userDoc.data().role === 'colono') {
                await processColonoQR(userDoc);
                return;
            }

            Alert.alert("Acceso Denegado", "El código QR no es válido o no está reconocido.");
            setScanned(false);
        } catch (error) {
            console.error("Error al validar QR: ", error);
            Alert.alert("Error", "Ocurrió un problema al verificar el QR.");
            setScanned(false);
        }
    };

    const processVisitQR = async (visitDoc) => {
        const visitInfo = { id: visitDoc.id, ...visitDoc.data() };

        if (visitInfo.status === 'used' || visitInfo.status === 'rejected') {
            Alert.alert("Acceso Denegado", `Este código QR ya fue utilizado o está inactivo (Estado: ${visitInfo.status}).`);
            setScanned(false);
            return;
        }
        if (visitInfo.status !== 'active') {
            Alert.alert("Acceso Denegado", `Esta visita no está activa (Estado: ${visitInfo.status}).`);
            setScanned(false);
            return;
        }

        const currentTrack = visitInfo.track || 'out';
        const currentScanType = (currentTrack === 'out') ? 'entry' : 'exit';
        setScanType(currentScanType);

        let warningMessage = null;
        // --- ¡CORRECCIÓN! AÑADIR CHECK DE freeAccess ---
        if (visitInfo.isRecurring && !visitInfo.freeAccess && visitInfo.recurringSchedule && currentScanType === 'entry') {
            const schedule = visitInfo.recurringSchedule;
            const now = moment();
            const currentDayIndex = now.day();
            const currentTime = now.format('HH:mm');
            if (schedule.days.length > 0 && !schedule.days.includes(currentDayIndex)) {
                warningMessage = "Esta visita no tiene acceso permitido el día de hoy.";
            } else if (currentTime < schedule.startTime || currentTime > schedule.endTime) {
                warningMessage = `El horario permitido es de ${schedule.startTime} a ${schedule.endTime}.`;
            }
        }
        setScheduleWarning(warningMessage);

        const propertyIdToQuery = visitInfo.propertyId || null;
        if (propertyIdToQuery) {
            const sanctionsQuery = query(
                collection(db, 'sanctions'),
                where('propertyId', '==', propertyIdToQuery),
                where('notifyGuard', '==', true),
                where('status', '==', 'pending')
            );
            const sanctionsSnapshot = await getDocs(sanctionsQuery);
            setPropertySanctions(sanctionsSnapshot.docs.map(d => d.data()));
        }

        setVisitData(visitInfo);
        setScannedDataType('visit');
        setIsResultModalVisible(true);
    };

    const processColonoQR = async (userDoc) => {
        const colonoInfo = { id: userDoc.id, ...userDoc.data() };
        const propertyIds = colonoInfo.propertyIds || [];
        let vehicles = [];
        let allSanctions = [];

        if (propertyIds.length > 0) {
            const propertiesQuery = query(collection(db, 'properties'), where('__name__', 'in', propertyIds));
            const propertiesSnapshot = await getDocs(propertiesQuery);
            propertiesSnapshot.docs.forEach(doc => {
                const propVehicles = doc.data().vehicles || [];
                vehicles = [...vehicles, ...propVehicles];
            });
            const sanctionsQuery = query(
                collection(db, 'sanctions'),
                where('propertyId', 'in', propertyIds),
                where('notifyGuard', '==', true),
                where('status', '==', 'pending')
            );
            const sanctionsSnapshot = await getDocs(sanctionsQuery);
            allSanctions = sanctionsSnapshot.docs.map(d => d.data());
        }

        setColonoData(colonoInfo);
        setColonoVehicles(vehicles);
        setPropertySanctions(allSanctions);
        setScannedDataType('colono');
        setIsColonoModalVisible(true);
    };

    const handleAllowColonoAccess = async (isExit) => {
        if (!colonoData) return;
        setLoading(true);
        try {
            const action = isExit ? 'colono_exit' : 'colono_entry';
            const newTrack = isExit ? 'out' : 'driveIn';

            await addDoc(collection(db, 'accessLogs'), {
                action: action,
                userId: colonoData.id,
                visitorName: colonoData.name,
                propertyAddress: colonoData.houseNumbers?.join(', ') || 'N/A',
                fraccionamientoId: userData?.fraccionamientoId,
                guardId: auth.currentUser?.uid,
                timestamp: serverTimestamp(),
            });
            await updateDoc(doc(db, 'users', colonoData.id), { track: newTrack });
            Alert.alert("Acceso Permitido", `Se ha registrado la ${isExit ? 'salida' : 'entrada'} de ${colonoData.name}.`);
        } catch (error) {
            console.error("Error al registrar acceso colono:", error);
            Alert.alert("Error", "No se pudo registrar el acceso.");
        } finally {
            setLoading(false);
            closeModalAndReset();
        }
    };

    const handleAllowVisitEntry = async (photoUri = null) => {
        if (!visitData) return;
        setIsCameraModalVisible(false);
        if (photoUri) {
            setIsUploading(true);
            setUploadProgress(0);
        }
        try {
            let imageUrl = null;
            if (photoUri) {
                imageUrl = await uploadImageAsync(photoUri);
            }
            await addDoc(collection(db, 'accessLogs'), {
                action: 'allowed',
                visitId: visitData.id,
                visitorName: visitData.visitorName,
                propertyAddress: visitData.propertyAddress,
                fraccionamientoId: userData?.fraccionamientoId,
                guardId: auth.currentUser?.uid,
                timestamp: serverTimestamp(),
                vehiclePhotoUrl: imageUrl,
            });

            const visitRef = doc(db, 'visits', visitData.id);
            await updateDoc(visitRef, { track: 'in', lastEntryAt: serverTimestamp() });

            Alert.alert("Acceso Permitido", `Se ha registrado la entrada de ${visitData.visitorName}.`);
            router.push("/(app)/guardia/bitacora")
        } catch (error) {
            console.error("Error al permitir acceso:", error);
            Alert.alert("Error", error.message || "No se pudo registrar el acceso.");
        } finally {
            setIsUploading(false);
            closeModalAndReset();
        }
    };

    const handleAllowVisitExit = async (isFinalExit) => {
        if (!visitData) return;
        setLoading(true);
        try {
            await addDoc(collection(db, 'accessLogs'), {
                action: 'exit',
                visitId: visitData.id,
                visitorName: visitData.visitorName,
                propertyAddress: visitData.propertyAddress,
                guardId: auth.currentUser?.uid,
                timestamp: serverTimestamp(),
            });

            const visitRef = doc(db, 'visits', visitData.id);
            if (isFinalExit || !visitData.isRecurring) {
                await updateDoc(visitRef, { status: 'used', track: 'out', usedAt: serverTimestamp() });
            } else {
                await updateDoc(visitRef, { track: 'out' });
            }
            Alert.alert("Salida Registrada", `Se ha registrado la salida de ${visitData.visitorName}.`);
        } catch (error) {
            console.error("Error al registrar salida:", error);
            Alert.alert("Error", "No se pudo registrar la salida.");
        } finally {
            setLoading(false);
            closeModalAndReset();
        }
    };

    const handleRejectEntry = () => {
        if (!visitData) return;
        Alert.prompt(
            "Rechazar Acceso",
            "Por favor, especifica el motivo del rechazo:",
            async (reason) => {
                if (reason) {
                    try {
                        await addDoc(collection(db, 'accessLogs'), {
                            action: 'rejected',
                            visitId: visitData.id,
                            visitorName: visitData.visitorName,
                            propertyAddress: visitData.propertyAddress,
                            guardId: auth.currentUser?.uid,
                            timestamp: serverTimestamp(),
                            rejectionReason: reason,
                        });
                        if (!visitData.isRecurring) {
                            const visitRef = doc(db, 'visits', visitData.id);
                            await updateDoc(visitRef, { status: 'rejected' });
                        }
                        Alert.alert("Acceso Rechazado", "Se ha registrado el motivo del rechazo.");
                    } catch (error) {
                        console.error("Error al rechazar:", error);
                        Alert.alert("Error", "No se pudo registrar el rechazo.");
                    } finally {
                        closeModalAndReset();
                    }
                }
            }
        );
    };

    const handleCallColono = async () => {
        if (!visitData) return;
        try {
            const userRef = doc(db, 'users', visitData.colonoId);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists() && userSnap.data().phone) {
                Linking.openURL(`tel:${userSnap.data().phone}`);
            } else {
                Alert.alert("Sin contacto", "El colono no tiene un número de teléfono registrado.");
            }
        } catch (error) {
            console.error("Error al llamar colono:", error);
            Alert.alert("Error", "No se pudo obtener la información del colono.");
        }
    };

    const closeModalAndReset = () => {
        setIsResultModalVisible(false);
        setIsColonoModalVisible(false);
        setIsCameraModalVisible(false);
        setVisitData(null);
        setColonoData(null);
        setColonoVehicles([]);
        setPropertySanctions([]);
        setScheduleWarning(null);
        setScanned(false);
        setScannedDataType(null);
        setUploadProgress(0);
        setScanType('entry');
    };

    const handleOpenCameraButton = () => {
        setIsResultModalVisible(false);
        setIsCameraModalVisible(true);
    };

    if (hasPermission === null) {
        return <View style={styles.centerTextContainer}><Text>Solicitando permiso de cámara...</Text></View>;
    }
    if (hasPermission === false) {
        return (
            <View style={styles.centerTextContainer}>
                <Text style={{ textAlign: 'center', marginBottom: 20 }}>No se ha concedido acceso a la cámara.</Text>
                <Button title="Conceder Permiso" onPress={async () => {
                    const { status } = await Camera.requestCameraPermissionsAsync();
                    setHasPermission(status === 'granted');
                }} />
            </View>
        );
    }

    return (
        <View style={styles.container}>


            {isFocused && (
                <CameraView
                    onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                    style={StyleSheet.absoluteFillObject}
                />
            )}

            <View style={styles.overlay}>
                <Text style={styles.scanText}>Apunta la cámara al código QR</Text>
                <View style={styles.scannerFrame} />
            </View>

            <VisitScanModal
                visible={isResultModalVisible}
                visitData={visitData}
                sanctions={propertySanctions}
                scheduleWarning={scheduleWarning}
                scanType={scanType}
                onClose={closeModalAndReset}
                onAllowEntryPress={handleOpenCameraButton}
                onAllowExitPress={handleAllowVisitExit}
                onRejectPress={handleRejectEntry}
                onCallColono={handleCallColono}
                fName={fraccionamientoName}
            />

            <ColonoScanModal
                visible={isColonoModalVisible}
                colonoData={colonoData}
                vehicles={colonoVehicles}
                sanctions={propertySanctions}
                onClose={closeModalAndReset}
                onAllowAccess={handleAllowColonoAccess}
            />

            <CameraModal
                visible={isCameraModalVisible}
                onClose={() => {
                    setIsCameraModalVisible(false);
                    closeModalAndReset();
                }}
                onPictureTaken={(uri) => {
                    handleAllowVisitEntry(uri);
                }}
            />

            {isUploading && (
                <View style={styles.uploadOverlay}>
                    <Spinner size="large" color="white" />
                    <Text style={styles.uploadText}>Subiendo foto... {Math.round(uploadProgress)}%</Text>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: 'black' },
    centerTextContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
    overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
    scanText: { color: 'white', fontSize: 18, marginBottom: 20, fontWeight: '600' },
    scannerFrame: { width: 250, height: 250, borderWidth: 2, borderColor: 'white', borderRadius: 10 },
    cameraButton: { position: 'absolute', bottom: 50, alignSelf: 'center', width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'white' },
    cameraCloseButton: { position: 'absolute', top: 60, left: 20, padding: 10 },
    uploadOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0, 0, 0, 0.8)', justifyContent: 'center', alignItems: 'center', zIndex: 10 },
    uploadText: { color: 'white', fontSize: 18, marginTop: 12, fontWeight: 'bold' },
});