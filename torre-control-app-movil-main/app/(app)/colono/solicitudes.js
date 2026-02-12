import { useAuth } from '@/app/context/AuthContext';
import { auth, db } from '@/app/utils/firebaseClient';
import { Link, useFocusEffect } from 'expo-router';
import { collection, doc, getDoc, getDocs, orderBy, query, updateDoc, where } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet } from 'react-native';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Box,
    Button,
    ButtonIcon,
    ButtonSpinner,
    ButtonText,
    Divider,
    FormControl, FormControlLabel, FormControlLabelText,
    Heading,
    HStack,
    Icon,
    Input, InputField,
    Pressable,
    Spinner,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { BellOff, Car, Check, Hash, User, Whatsapp, X } from 'lucide-react-native';

// --- IMPORTACIONES PARA QR Y COMPARTIR ---
import { FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { TouchableOpacity } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import ViewShot from 'react-native-view-shot';

moment.locale('es');

// --- CONSTANTES DE COLOR ---
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";
const BACKGROUND_COLOR = "#FFFFFF";



// --- CONSTANTES DE DISEÑO ---
const PRIMARY_COLOR = '#000000';
const SECONDARY_COLOR = '#05261A';
const ALTERNATIVE_COLOR = '#E0F252';
const LIGHT_GREY_BG = '#F7F7F7';
const TEXT_COLOR_PRIMARY = '#062d22';
const TEXT_COLOR_SECONDARY = '#6E6E73';
const TEXT_COLOR_TERTIARY = '#AEAEB2';

const SHADOW_STYLE = Platform.select({
    ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12 },
    android: { elevation: 3 },
});
// Función propia para generar el ID del QR
const generateQrId = () => {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substring(2, 9);
    return `${timestamp}-${randomPart}`;
};

// --- COMPONENTE DE TARJETA "PASE DE VISITA" PARA COMPARTIR ---
const VisitPassCard = React.forwardRef(({ visitData }, ref) => (
    <ViewShot ref={ref} options={{ fileName: "Pase-Visita", format: "png", quality: 1.0 }}>
        <Box bg={COLOR_BASE} p="$6" rounded="$2xl" w={320}>
            <VStack space="md" alignItems="center">
                <Heading color={COLOR_ACCENT} size="lg">PASE DE VISITA</Heading>
                <Box bg="$white" p="$4" rounded="$lg">
                    <QRCode value={visitData.qrId} size={180} color={COLOR_BASE} />
                </Box>
                <VStack space="sm" w="$full" alignItems="center">
                    <Text size="lg" color="$white" fontWeight="$bold">{visitData.visitorName}</Text>
                    <Divider bg="$coolGray500" my="$2" />
                    <Text size="sm" color="$coolGray300">Visita a: <Text color="$white" fontWeight="$medium">{visitData.colonoName}</Text></Text>
                    <Text size="sm" color="$coolGray300">Propiedad: <Text color="$white" fontWeight="$medium">{visitData.propertyAddress}</Text></Text>
                    <Text size="sm" color="$coolGray300">Fecha: <Text color="$white" fontWeight="$medium">{moment(visitData.visitStartDate?.toDate()).format('D MMM YYYY')}</Text></Text>
                </VStack>
            </VStack>
        </Box>
    </ViewShot>
));

// --- MODAL PARA COMPARTIR EL QR (CORREGIDO) ---
const QrShareModal = ({ visible, onClose, visitData }) => {
    const qrCodeRef = useRef();

    const onShare = async () => {
        if (!qrCodeRef.current) {
            Alert.alert("Error", "No se puede capturar la imagen del QR.");
            return;
        }
        try {
            const uri = await qrCodeRef.current.capture();
            const message = `
¡Hola ${visitData.visitorName}!

Aquí tienes tu pase de acceso para visitarme en *${visitData.propertyAddress}*.

*Instrucciones de Acceso:*
1.  Guarda esta imagen en tu galería.
2.  Preséntala al guardia de seguridad en la caseta.
3.  El guardia escaneará el código QR para validar tu entrada.

¡Te espero!
`;
            if (!(await Sharing.isAvailableAsync())) {
                Alert.alert("Error", "La función de compartir no está disponible en este dispositivo.");
                return;
            }
            await Sharing.shareAsync(uri, {
                mimeType: 'image/png',
                dialogTitle: 'Compartir Pase de Visita',
                message: message
            });
        } catch (e) {
            console.log(e);
            Alert.alert("Error", "No se pudo compartir el pase de visita.");
        }
    };

    return (
        <Modal transparent={true} visible={visible} onRequestClose={onClose} animationType="fade">
            <Box flex={1} bg="rgba(0, 0, 0, 0.7)" justifyContent="center" alignItems="center" px="$4">
                <Box bg="$white" rounded="$2xl" p="$6" w="$full" maxHeight="90%">
                    <Pressable position="absolute" top="$4" right="$4" onPress={onClose} p="$2" zIndex={10}>
                        <Icon as={X} color="$coolGray400" />
                    </Pressable>
                    <VStack alignItems="center" space="md">
                        <Heading size="xl" color={COLOR_BASE}>¡Visita Aprobada!</Heading>
                        <Text textAlign="center" color="$coolGray500">Comparte este pase de visita con {visitData.visitorName}.</Text>
                        <VisitPassCard visitData={visitData} ref={qrCodeRef} />
                        <Button size="lg" bg={COLOR_BASE} rounded="$lg" w="$full" onPress={onShare}>
                            <ButtonIcon as={Whatsapp} mr="$2" color={COLOR_ACCENT} />
                            <ButtonText color={COLOR_ACCENT}>Compartir Pase</ButtonText>
                        </Button>
                        <Button variant="underline" action="secondary" size="sm" onPress={onClose} mt="$2">
                            <ButtonText>Cerrar</ButtonText>
                        </Button>
                    </VStack>
                </Box>
            </Box>
        </Modal>
    );
};

// --- NUEVO MODAL PARA EDITAR Y APROBAR ---
const EditRequestModal = ({ visible, onClose, onApprove, visit }) => {
    if (!visit) return null;

    const [visitorName, setVisitorName] = useState(visit.visitorName || '');
    const [vehiclePlates, setVehiclePlates] = useState(visit.vehicle?.plates || '');
    const [vehicleType, setVehicleType] = useState(visit.vehicle?.type || '');
    const [vehicleColor, setVehicleColor] = useState(visit.vehicle?.color || '');
    const [isSaving, setIsSaving] = useState(false);

    // Sincronizar estado si la 'visit' prop cambia
    useEffect(() => {
        setVisitorName(visit.visitorName || '');
        setVehiclePlates(visit.vehicle?.plates || '');
        setVehicleType(visit.vehicle?.type || '');
        setVehicleColor(visit.vehicle?.color || '');
    }, [visit]);

    const handleApprove = async () => {
        if (!visitorName.trim()) {
            Alert.alert("Dato Requerido", "El nombre del visitante no puede estar vacío.");
            return;
        }
        setIsSaving(true);
        try {
            const newQrId = generateQrId();
            const visitRef = doc(db, 'visits', visit.id);

            const updatedData = {
                visitorName: visitorName.trim(),
                vehicle: {
                    plates: vehiclePlates.toUpperCase(),
                    type: vehicleType,
                    color: vehicleColor
                },
                status: 'active',
                qrId: newQrId,
                approvedAt: new Date()
            };

            await updateDoc(visitRef, updatedData);

            // Pasamos los datos completos y actualizados a la siguiente función
            onApprove({ ...visit, ...updatedData });

        } catch (error) {
            console.error("Error al aprobar:", error);
            Alert.alert("Error", "No se pudo aprobar la solicitud.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Modal transparent={true} visible={visible} onRequestClose={onClose} animationType="fade">
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
                <Box flex={1} bg="rgba(0, 0, 0, 0.7)" justifyContent="center" alignItems="center" px="$4">
                    <Box bg="$white" rounded="$2xl" p="$6" w="$full" maxHeight="90%">
                        <Pressable position="absolute" top="$4" right="$4" onPress={onClose} p="$2" zIndex={10}>
                            <Icon as={X} color="$coolGray400" />
                        </Pressable>
                        <ScrollView showsVerticalScrollIndicator={false}>
                            <Heading size="xl" color={COLOR_BASE} mb="$6">Revisar y Aprobar</Heading>

                            <VStack space="lg">
                                <FormControl isRequired>
                                    <FormControlLabel mb="$1"><FormControlLabelText>Nombre del Visitante</FormControlLabelText></FormControlLabel>
                                    <Input variant="outline" size="md" bg="$coolGray50">
                                        <Icon as={User} size="md" color="$coolGray400" ml="$3" />
                                        <InputField value={visitorName} onChangeText={setVisitorName} />
                                    </Input>
                                </FormControl>

                                <Divider my="$2" />
                                <Heading size="md" color={COLOR_BASE}>Vehículo </Heading>

                                <FormControl>
                                    <FormControlLabel mb="$1"><FormControlLabelText>Placas</FormControlLabelText></FormControlLabel>
                                    <Input variant="outline" size="md" bg="$coolGray50">
                                        <Icon as={Hash} size="md" color="$coolGray400" ml="$3" />
                                        <InputField value={vehiclePlates} onChangeText={setVehiclePlates} autoCapitalize="characters" />
                                    </Input>
                                </FormControl>
                                <FormControl>
                                    <FormControlLabel mb="$1"><FormControlLabelText>Tipo</FormControlLabelText></FormControlLabel>
                                    <Input variant="outline" size="md" bg="$coolGray50">
                                        <Icon as={Car} size="md" color="$coolGray400" ml="$3" />
                                        <InputField value={vehicleType} onChangeText={setVehicleType} placeholder="Ej: Sedán, SUV" />
                                    </Input>
                                </FormControl>
                                <FormControl>
                                    <FormControlLabel mb="$1"><FormControlLabelText>Color</FormControlLabelText></FormControlLabel>
                                    <Input variant="outline" size="md" bg="$coolGray50">
                                        <Icon as={Car} size="md" color="$coolGray400" ml="$3" />
                                        <InputField value={vehicleColor} onChangeText={setVehicleColor} placeholder="Ej: Blanco" />
                                    </Input>
                                </FormControl>
                                <HStack space="md" mt="$6">
                                    <Button flex={1} variant="outline" action="secondary" onPress={onClose} rounded="$lg">
                                        <ButtonText>Cancelar</ButtonText>
                                    </Button>
                                    <Button flex={1} bg={COLOR_BASE} onPress={handleApprove} rounded="$lg" isDisabled={isSaving}>
                                        {isSaving && <ButtonSpinner color={COLOR_ACCENT} />}
                                        <ButtonIcon as={Check} mr="$2" color={COLOR_ACCENT} />
                                        <ButtonText color={COLOR_ACCENT}>Aprobar</ButtonText>
                                    </Button>
                                </HStack>
                            </VStack>
                        </ScrollView>
                    </Box>
                </Box>
            </KeyboardAvoidingView>
        </Modal>
    );
};

// --- COMPONENTE RequestItem (SIN CAMBIOS) ---
const RequestItem = ({ item, onAction }) => {
    const hasVehicleInfo = item.vehicle && (item.vehicle.plates || item.vehicle.type || item.vehicle.color);
    const formatDateTime = (timestamp) => {
        if (!timestamp?.seconds) return 'No especificado';
        return new Date(timestamp.seconds * 1000).toLocaleString('es-ES', {
            weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
        });
    };

    return (
        <Box bg="$white" rounded="$2xl" p="$5" mb="$4" shadow="1" borderWidth="$1" borderColor="$coolGray100">
            <VStack space="md">
                <VStack>
                    <Text size="xs" color="$coolGray400" fontWeight="$medium" textTransform="uppercase">Visitante</Text>
                    <Heading size="lg">{item.visitorName}</Heading>
                    <Text size="sm" color="$coolGray500">{item.visitorEmail || 'Sin email'}</Text>
                </VStack>
                <Divider />
                <VStack space="sm">
                    <HStack justifyContent="space-between"><Text color="$coolGray500">Desde:</Text><Text fontWeight="$medium">{formatDateTime(item.visitStartDate)}</Text></HStack>
                    <HStack justifyContent="space-between"><Text color="$coolGray500">Hasta:</Text><Text fontWeight="$medium">{formatDateTime(item.visitEndDate)}</Text></HStack>
                    <HStack justifyContent="space-between"><Text color="$coolGray500">Tipo:</Text><Text fontWeight="$medium">{item.visitType}</Text></HStack>
                </VStack>
                {hasVehicleInfo && (
                    <>
                        <Divider />
                        <VStack space="sm">
                            <Text size="xs" color="$coolGray400" fontWeight="$medium" textTransform="uppercase">Vehículo</Text>
                            <HStack justifyContent="space-between"><Text color="$coolGray500">Placas:</Text><Text fontWeight="$medium">{item.vehicle.plates || 'N/A'}</Text></HStack>
                            <HStack justifyContent="space-between"><Text color="$coolGray500">Tipo:</Text><Text fontWeight="$medium">{item.vehicle.type || 'N/A'}</Text></HStack>
                            <HStack justifyContent="space-between"><Text color="$coolGray500">Color:</Text><Text fontWeight="$medium">{item.vehicle.color || 'N/A'}</Text></HStack>
                        </VStack>
                    </>
                )}
                <HStack space="md" mt="$4">
                    <Button flex={1} variant="outline" action="negative" onPress={() => onAction(item, 'reject')} rounded="$lg">
                        <ButtonIcon as={X} mr="$2" />
                        <ButtonText>Rechazar</ButtonText>
                    </Button>
                    <Button flex={1} bg={COLOR_BASE} sx={{ ":hover": { bg: "$coolGray800" } }} onPress={() => onAction(item, 'accept')} rounded="$lg">
                        <ButtonIcon as={Check} mr="$2" color={COLOR_ACCENT} />
                        <ButtonText color={COLOR_ACCENT}>Revisar</ButtonText>
                    </Button>
                </HStack>
            </VStack>
        </Box>
    );
};

export default function SolicitudesScreen() {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();
    const [userProfile, setUserProfile] = useState(null);

    // --- ESTADOS ACTUALIZADOS PARA EL NUEVO FLUJO ---
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isQrModalOpen, setIsQrModalOpen] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [visitToShare, setVisitToShare] = useState(null);

    const fetchUserProfile = async () => {
        if (user && !userProfile) {
            try {
                const userDoc = await getDoc(doc(db, 'users', user.uid));
                if (userDoc.exists()) {
                    setUserProfile(userDoc.data());
                }
            } catch (error) {
                console.error("Error al obtener el perfil:", error);
            }
        }
    };

    const fetchRequests = async () => {
        setLoading(true);
        try {
            if (!auth.currentUser) {
                setRequests([]);
                return;
            }
            const q = query(
                collection(db, 'visits'),
                where('colonoId', '==', auth.currentUser.uid),
                where('status', '==', 'pending_approval'),
                orderBy('createdAt', 'desc')
            );
            const snapshot = await getDocs(q);
            const requestsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setRequests(requestsData);
        } catch (error) {
            console.error("Error fetching requests:", error);
            Alert.alert("Error", "No se pudieron cargar las solicitudes");
            setRequests([]);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchUserProfile();
            fetchRequests();
        }, [user])
    );

    // --- LÓGICA DE handleAction ACTUALIZADA ---
    const handleAction = async (item, action) => {
        if (action === 'accept') {
            // 1. Abre el modal de edición
            setSelectedRequest(item);
            setIsEditModalOpen(true);
        } else if (action === 'reject') {
            // 2. La lógica de rechazar sigue igual
            Alert.alert(
                "Rechazar Solicitud",
                "¿Estás seguro de que quieres rechazar esta solicitud?",
                [
                    { text: "Cancelar", style: "cancel" },
                    {
                        text: "Sí, Rechazar",
                        style: "destructive",
                        onPress: async () => {
                            try {
                                const visitRef = doc(db, 'visits', item.id);
                                await updateDoc(visitRef, {
                                    status: 'rejected',
                                    rejectedAt: new Date()
                                });
                                Alert.alert("Solicitud Rechazada", "La visita ha sido rechazada.");
                                fetchRequests();
                            } catch (error) {
                                console.error("Error processing request:", error);
                                Alert.alert("Error", "No se pudo procesar la solicitud.");
                            }
                        }
                    }
                ]
            );
        }
    };

    // --- NUEVA FUNCIÓN: Se llama desde el EditRequestModal ---
    const handleApproveAndShare = (approvedVisitData) => {
        // Preparamos los datos finales para el pase de visita
        const visitDataForModal = {
            ...approvedVisitData,
            colonoName: userProfile?.name || user?.email
        };

        // Cerramos el modal de edición y abrimos el de compartir QR
        setIsEditModalOpen(false);
        setVisitToShare(visitDataForModal);
        setIsQrModalOpen(true);
        fetchRequests(); // Refrescar la lista de fondo
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <Box p="$6">
                <Heading size="3xl" color={COLOR_BASE}>Solicitudes</Heading>
                <Text color="$coolGray500">Gestiona las solicitudes de visita pendientes.</Text>
            </Box>

            {loading ? (
                <Box flex={1} justifyContent="center" alignItems="center">
                    <Spinner size="large" />
                </Box>
            ) : (
                <FlatList
                    data={requests}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => (
                        <RequestItem item={item} onAction={handleAction} />
                    )}
                    ListEmptyComponent={
                        <Box bg="$white" rounded="$2xl" p="$8" m="$4" alignItems="center">
                            <Icon as={BellOff} size="xl" color="$coolGray300" />
                            <Heading size="md" mt="$4">No hay solicitudes pendientes</Heading>
                            <Text textAlign="center" mt="$2" color="$coolGray500">
                                Cuando un visitante use tu código de propiedad, su solicitud aparecerá aquí.
                            </Text>
                        </Box>
                    }
                    contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
                    showsVerticalScrollIndicator={false}
                />
            )}


            <Link href="/colono/mis-propiedades" asChild>
                <TouchableOpacity style={styles.fab2}>
                    <MaterialIcons name="key" size={24} color={ALTERNATIVE_COLOR} />
                </TouchableOpacity>
            </Link>

            <Link href="/colono/registrarVisita" asChild>
                <TouchableOpacity style={styles.fab}>
                    <FontAwesome5 name="plus" size={22} color={BACKGROUND_COLOR} />
                </TouchableOpacity>
            </Link>

            {/* --- RENDERIZAR AMBOS MODALES --- */}
            {selectedRequest && (
                <EditRequestModal
                    visible={isEditModalOpen}
                    onClose={() => setIsEditModalOpen(false)}
                    visit={selectedRequest}
                    onApprove={handleApproveAndShare}
                />
            )}

            {visitToShare && (
                <QrShareModal
                    visible={isQrModalOpen}
                    onClose={() => setIsQrModalOpen(false)}
                    visitData={visitToShare}
                />
            )}
        </SafeAreaView>
    );
}




// --- HOJA DE ESTILOS COMPLETA (CON NUEVOS ESTILOS) ---
const styles = StyleSheet.create({
    fab: { position: 'absolute', right: 24, bottom: 40, backgroundColor: PRIMARY_COLOR, width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', ...SHADOW_STYLE },
    fab2: { position: 'absolute', right: 24, bottom: 120, backgroundColor: SECONDARY_COLOR, width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', ...SHADOW_STYLE },
});