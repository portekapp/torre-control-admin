import { db } from '@/app/utils/firebaseClient';
import { router, useFocusEffect, useRouter } from 'expo-router';
import { collection, doc, onSnapshot, orderBy, query, updateDoc, where } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Linking, Modal, Platform, RefreshControl, SafeAreaView, ScrollView } from 'react-native';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Badge,
    BadgeIcon,
    BadgeText,
    Box,
    Button,
    ButtonIcon,
    ButtonText,
    FormControl, FormControlLabel, FormControlLabelText,
    Heading,
    HStack,
    Icon,
    Image,
    Pressable,
    Spinner,
    Text,
    Textarea, TextareaInput,
    VStack
} from '@gluestack-ui/themed';
import { AlertCircle, Building, Check, Eye, FileText, LogIn, Package, Phone, X } from 'lucide-react-native';

moment.locale('es');
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";

// --- FUNCIÓN AUXILIAR PARA THUMBNAILS DE FOTOS ---
const PhotoThumbnail = ({ label, url }) => {
    if (!url) return null;
    return (
        <VStack alignItems="center" space="xs" w={100}>
            <Image
                source={{ uri: url }}
                alt={label}
                style={{ width: 100, height: 100, borderRadius: 8, borderWidth: 1, borderColor: '#ccc' }}
                resizeMode="cover"
            />
            <Text size="2xs" color="$coolGray500" textAlign="center">{label}</Text>
        </VStack>
    );
};

// --- MODAL DE DETALLES Y GESTIÓN (AUDITORÍA) ---
const DeliveryDetailModal = ({ visible, onClose, request, onAllow, onCall, setRequestState, onUpdateRequests }) => {
    const [observations, setObservations] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (request) {
            setObservations(request.guardObservations || '');
        }
    }, [request]);

    if (!request) return null;

    // --- FUNCIÓN CORREGIDA: ACTUALIZAR ESTADO DEL DESTINATARIO (MANUAL) ---
    const updateDestinationStatus = async (colonoId, status) => {
        setIsSaving(true);
        try {
            const requestRef = doc(db, 'multiDeliveryRequests', request.id);

            const newDestinations = request.destinations.map(dest => {
                if (dest.colonoId === colonoId) {
                    return { ...dest, status: status, changedByGuard: true, guardActionTime: new Date() };
                }
                return dest;
            });

            // 1. Escribir en la base de datos
            await updateDoc(requestRef, {
                destinations: newDestinations
            });

            // 2. ACTUALIZAR EL ESTADO LOCAL INMEDIATAMENTE
            setRequestState(prev => ({ // Usar el setter pasado por prop para actualizar el modal
                ...prev,
                destinations: newDestinations
            }));

            Alert.alert("Estado Actualizado", `El estado del colono ha sido marcado como "${status}".`);
            onUpdateRequests(); // Esto garantiza que la FlatList principal sepa que hubo un cambio
        } catch (error) {
            Alert.alert("Error", "No se pudo actualizar el estado del colono.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleAllowPress = async () => {
        // 🚫 VALIDACIÓN CRÍTICA
        const hasPendingDestinations = request.destinations.some(
            dest => dest.status === 'pending'
        );

        if (hasPendingDestinations) {
            Alert.alert(
                "Colonos sin autorizar",
                "Hay colonos con estado pendiente.\n\nModifica manualmente su estado o confirma su respuesta por llamada antes de continuar."
            );
            return;
        }

        setIsSaving(true);

        try {
            const requestRef = doc(db, 'multiDeliveryRequests', request.id);

            await updateDoc(requestRef, {
                guardObservations: observations
            });

            onAllow(request);

            router.replace("/(app)/guardia")
        } catch (error) {
            console.error("Error al autorizar:", error);
            Alert.alert("Error", "Ocurrió un problema al procesar la autorización.");
        } finally {
            setIsSaving(false);
        }
    };


    return (
        <Modal transparent={true} visible={visible} onRequestClose={onClose} animationType="slide">
            <Box flex={1} bg="rgba(0,0,0,0.5)">
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end' }}>
                    <Box bg="$white" borderTopLeftRadius="$2xl" borderTopRightRadius="$2xl" h="85%" shadow="5">

                        <HStack p="$4" justifyContent="space-between" alignItems="center" borderBottomWidth="$1" borderColor="$coolGray200">
                            <Heading size="lg" color={COLOR_BASE}>Auditoría de Acceso</Heading>
                            <Pressable onPress={onClose} p="$2">
                                <Icon as={X} color="$coolGray500" size="lg" />
                            </Pressable>
                        </HStack>

                        <ScrollView
                            contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
                            keyboardDismissMode="on-drag"
                        >
                            {/* 1. SECCIÓN PRINCIPAL */}
                            <VStack space="md" mb="$6" borderBottomWidth="$1" borderColor="$coolGray100" pb="$4">
                                <HStack alignItems="center" space="md">
                                    <Box bg={COLOR_BASE} p="$3" rounded="$full"><Icon as={Building} color={COLOR_ACCENT} size="md" /></Box>
                                    <VStack>
                                        <Heading size="md" color={COLOR_BASE}>{request.repartidorCompany}</Heading>
                                        <Text size="sm" color="$coolGray600">{request.repartidorName}</Text>
                                    </VStack>
                                </HStack>
                                <Text size="xs" color="$coolGray400" mt="$1">ID: {request.identificationId} | Reg. {moment(request.createdAt?.toDate()).fromNow()}</Text>
                            </VStack>

                            {/* 2. EVIDENCIA FOTOGRÁFICA */}
                            <VStack space="xs" mb="$6">
                                <Heading size="sm" color={COLOR_BASE} borderBottomWidth="$1" borderColor="$coolGray200" pb="$2">Evidencia Fotográfica</Heading>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                    <HStack space="md" py="$2">
                                        <PhotoThumbnail label="1. Identificación" url={request.identificationPhotoUrl} />
                                        <PhotoThumbnail label="2. Selfie Grupal" url={request.selfiePhotoUrl} />
                                        <PhotoThumbnail label="3. Vehículo" url={request.vehiclePhotoUrl} />
                                        <PhotoThumbnail label="4. Cargamento" url={request.cargoPhotoUrl} />
                                    </HStack>
                                </ScrollView>
                            </VStack>

                            {/* 3. DETALLES DE CARGA Y ACOMPAÑANTES */}
                            <VStack space="sm" mb="$6" borderBottomWidth="$1" borderColor="$coolGray100" pb="$4">
                                <Heading size="sm" color={COLOR_BASE}>Detalles de Ingreso</Heading>
                                <HStack justifyContent="space-between"><Text color="$coolGray500">Placas:</Text><Text fontWeight="bold">{request.vehiclePlates || 'N/A'}</Text></HStack>
                                <HStack justifyContent="space-between"><Text color="$coolGray500">Info. Vehículo:</Text><Text>{request.vehicleInfo || 'N/A'}</Text></HStack>
                                <HStack justifyContent="space-between"><Text color="$coolGray500">Cargamento:</Text><Text>{request.cargoDetails || 'Ninguno'}</Text></HStack>
                                <HStack justifyContent="space-between"><Text color="$coolGray500">Acompañantes:</Text><Text fontWeight="bold">{request.numberOfCompanions || 0}</Text></HStack>
                                {request.companionNames && request.companionNames.length > 0 && (
                                    <Text size="xs" color="$coolGray600">Nombres: {request.companionNames.join(', ')}</Text>
                                )}
                                <Text color="$coolGray600" mt="$2"><Text fontWeight="bold">Notas del Repartidor:</Text> {request.comments || 'Sin observaciones.'}</Text>
                            </VStack>

                            {/* 4. DESTINATARIOS Y GESTIÓN DE LLAMADA */}
                            <VStack space="md" mb="$6">
                                <Heading size="sm" color={COLOR_BASE} borderBottomWidth="$1" borderColor="$coolGray200" pb="$2">Gestión de Destinatarios</Heading>
                                {request.destinations?.map((dest, index) => {
                                    const isAccepted = dest.status === 'accepted';
                                    const isRejected = dest.status === 'rejected';
                                    const isUnmatched = dest.status === 'unmatched';
                                    const statusText = isAccepted ? "Aceptado" : (isRejected ? "Rechazado" : (isUnmatched ? "No Encontrado" : "Pendiente"));

                                    return (
                                        <Box key={index} bg={isAccepted ? "$green50" : isRejected ? "$red50" : "$coolGray50"} p="$3" rounded="$lg" borderWidth="$1" borderColor={isAccepted ? "$green200" : "$coolGray100"}>
                                            <HStack justifyContent="space-between" alignItems="center">
                                                <VStack flex={1} mr="$2">
                                                    <Text fontWeight="bold" color="$coolGray800">{dest.colonoName || dest.phone}</Text>
                                                    <Text size="xs" color="$coolGray500">{dest.propertyAddress || '---'}</Text>
                                                </VStack>
                                                <VStack alignItems="flex-end" space="xs">
                                                    <Badge size="sm" variant="solid" action={isAccepted ? "success" : isRejected ? "error" : "warning"} rounded="$sm">
                                                        <BadgeIcon as={isAccepted ? Check : (isRejected ? X : AlertCircle)} mr="$1" />
                                                        <BadgeText>{statusText}</BadgeText>
                                                    </Badge>
                                                </VStack>
                                            </HStack>

                                            {/* --- ACCIONES PARA COLONOS ENCONTRADOS Y PENDIENTES --- */}
                                            {dest.colonoId && dest.status === 'pending' && (
                                                <HStack justifyContent="flex-end" space="xs" mt="$2">
                                                    <Button size="xs" variant="link" onPress={() => onCall(dest.phone)}>
                                                        <ButtonIcon as={Phone} size="xs" color={COLOR_BASE} mr="$1" />
                                                        <ButtonText color={COLOR_BASE}>Llamar</ButtonText>
                                                    </Button>
                                                    <Button size="xs" action="success" onPress={() => updateDestinationStatus(dest.colonoId, 'accepted')}>
                                                        <ButtonIcon as={Check} size="xs" />
                                                        <ButtonText>Aprobar</ButtonText>
                                                    </Button>
                                                    <Button size="xs" action="negative" onPress={() => updateDestinationStatus(dest.colonoId, 'rejected')}>
                                                        <ButtonIcon as={X} size="xs" />
                                                        <ButtonText>Rechazar</ButtonText>
                                                    </Button>
                                                </HStack>
                                            )}
                                            {isUnmatched && (
                                                <Text size="xs" color="$red600" mt="$2">Colono no registrado en el sistema.</Text>
                                            )}
                                        </Box>
                                    );
                                })}
                            </VStack>


                            {/* 5. Campo de Observaciones del Guardia */}
                            <FormControl mb="$6">
                                <FormControlLabel mb="$2">
                                    <FormControlLabelText color={COLOR_BASE} fontWeight="bold">
                                        <Icon as={FileText} size="sm" color={COLOR_BASE} style={{ marginRight: 5, marginBottom: -2 }} />
                                        OBSERVACIONES GUARDIA
                                    </FormControlLabelText>
                                </FormControlLabel>
                                <Textarea size="md" isDisabled={isSaving} bg="$coolGray50" borderColor="$coolGray300">
                                    <TextareaInput
                                        placeholder="Placas verificadas, estado del vehículo, notas de seguridad..."
                                        value={observations}
                                        onChangeText={setObservations}
                                    />
                                </Textarea>
                            </FormControl>

                        </ScrollView>

                        {/* Footer con Botón de Acción */}
                        <Box p="$4" borderTopWidth="$1" borderColor="$coolGray200" bg="$white">
                            <Button
                                size="xl"
                                bg={COLOR_BASE}
                                rounded="$lg"
                                onPress={handleAllowPress}
                                isDisabled={isSaving}
                            >
                                {isSaving && <Spinner color={COLOR_ACCENT} mr="$2" />}
                                <ButtonIcon as={LogIn} mr="$2" color={COLOR_ACCENT} />
                                <ButtonText color={COLOR_ACCENT} fontWeight="bold">
                                    {isSaving ? "Guardando..." : "Autorizar Entrada"}
                                </ButtonText>
                            </Button>
                        </Box>
                    </Box>
                </KeyboardAvoidingView>
            </Box>
        </Modal>
    );
};

// --- COMPONENTE DE TARJETA DE LISTA ---
const RepartoItem = ({ item, onOpenDetails }) => {
    return (
        <Box bg="$white" rounded="$2xl" p="$5" mb="$4" shadow="1" borderWidth="$1" borderColor="$coolGray100">
            <HStack justifyContent="space-between" alignItems="center" mb="$3">
                <HStack space="md" alignItems="center" flex={1}>
                    <Box bg="$coolGray100" p="$2" rounded="$full">
                        <Icon as={Package} size="md" color={COLOR_BASE} />
                    </Box>
                    <VStack flex={1}>
                        <Heading size="sm" color={COLOR_BASE} isTruncated>{item.repartidorCompany}</Heading>
                        <Text size="xs" color="$coolGray500">{item.repartidorName}</Text>
                    </VStack>
                </HStack>
                <Text size="xs" color="$coolGray400">{moment(item.createdAt?.toDate()).fromNow()}</Text>
            </HStack>

            <Text size="sm" color="$coolGray600" mb="$4">
                Solicitud para <Text fontWeight="bold">{item.destinations?.length || 0}</Text> domicilios.
            </Text>

            <Button variant="outline" size="sm" borderColor={COLOR_BASE} onPress={() => onOpenDetails(item)} rounded="$lg">
                <ButtonIcon as={Eye} mr="$2" color={COLOR_BASE} />
                <ButtonText color={COLOR_BASE}>Ver Detalles / Gestionar</ButtonText>
            </Button>
        </Box>
    );
};

export default function GuardiaSolicitudesReparto() {
    const router = useRouter();
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);

    const [selectedRequest, setSelectedRequest] = useState(null);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false); // Estado para Pull-to-Refresh

    // --- FUNCIÓN PARA REFRESAR EL ESTADO LOCAL DESDE EL MODAL ---
    const updateRequestInList = useCallback((updatedRequest) => {
        setRequests(prev => prev.map(req =>
            req.id === updatedRequest.id ? { ...req, destinations: updatedRequest.destinations } : req
        ));
        // Actualizamos el request seleccionado para que el modal refleje el cambio
        setSelectedRequest(prev => prev ? { ...prev, destinations: updatedRequest.destinations } : null);

        // No es necesario forzar la recarga de toda la lista si usamos onSnapshot,
        // pero lo mantenemos para feedback visual.
    }, []);

    const fetchRequests = useCallback(() => {
        setLoading(true);
        const q = query(
            collection(db, 'multiDeliveryRequests'),
            where('status', '==', 'pending_guard'),
            orderBy('createdAt', 'desc')
        );
        const unsubscribe = onSnapshot(q, (snapshot) => {
            setRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setLoading(false);
            setIsRefreshing(false); // Detener el Pull-to-Refresh
        }, (error) => {
            console.error("Error fetching requests:", error);
            setLoading(false);
            setIsRefreshing(false);
        });
        return () => unsubscribe();
    }, []);

    useFocusEffect(useCallback(() => {
        const unsubscribe = fetchRequests();
        return () => unsubscribe();
    }, [fetchRequests]));

    const handleRefresh = useCallback(() => {
        setIsRefreshing(true);
        fetchRequests();
    }, [fetchRequests]);

    const handleOpenDetails = (item) => {
        setSelectedRequest(item);
        setIsModalVisible(true);
    };

    const handleCloseModal = () => {
        setIsModalVisible(false);
        setSelectedRequest(null);
    };

    const handleAllowAccess = (item) => {
        setIsModalVisible(false); // Cerrar modal primero
        router.push({
            pathname: '/guardia/accesoLibre',
            params: {
                name: item.repartidorName,
                company: item.repartidorCompany,
                multiDeliveryRequestId: item.id,
                guardObservations: item.guardObservations || ''
            }
        });
    };

    const handleCall = async (phone) => {
        if (!phone) {
            Alert.alert("Error", "Número no válido.");
            return;
        }
        try {
            Linking.openURL(`tel:${phone}`);
        } catch (e) {
            Alert.alert("Error", "No se pudo realizar la llamada.");
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            {loading && requests.length === 0 ? (
                <Box flex={1} justifyContent="center" alignItems="center"><Spinner size="large" color={COLOR_BASE} /></Box>
            ) : (
                <FlatList
                    data={requests}
                    renderItem={({ item }) => <RepartoItem item={item} onOpenDetails={handleOpenDetails} />}
                    keyExtractor={item => item.id}
                    ListHeaderComponent={
                        <Box px="$6" pt="$4" pb="$4">
                            <Heading size="2xl" color={COLOR_BASE}>Entregas Pendientes</Heading>
                            <Text color="$coolGray500" size="sm">Solicitudes de acceso múltiple.</Text>
                        </Box>
                    }
                    ListEmptyComponent={
                        <Box bg="$white" rounded="$2xl" p="$8" m="$4" alignItems="center">
                            <Icon as={Check} size="xl" color="$coolGray300" />
                            <Heading size="md" mt="$4">Todo al día</Heading>
                            <Text textAlign="center" mt="$2" color="$coolGray500">
                                No hay solicitudes de reparto pendientes.
                            </Text>
                        </Box>
                    }
                    contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
                    showsVerticalScrollIndicator={false}
                    // --- IMPLEMENTACIÓN DE PULL-TO-REFRESH ---
                    refreshControl={
                        <RefreshControl
                            refreshing={isRefreshing}
                            onRefresh={handleRefresh}
                            tintColor={COLOR_BASE}
                        />
                    }
                />
            )}

            {/* Modal de Detalles */}
            <DeliveryDetailModal
                visible={isModalVisible}
                request={selectedRequest}
                onClose={handleCloseModal}
                onAllow={handleAllowAccess}
                onCall={handleCall}
                onUpdateRequests={handleRefresh} // Llama a la función de refresco
                setRequestState={setSelectedRequest}
            />
        </SafeAreaView>
    );
}