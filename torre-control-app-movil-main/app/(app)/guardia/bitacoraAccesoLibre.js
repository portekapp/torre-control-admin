import { db } from '@/app/utils/firebaseClient';
import { useFocusEffect } from 'expo-router';
import { collection, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, SafeAreaView, ScrollView } from 'react-native';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Actionsheet, ActionsheetBackdrop, ActionsheetContent,
    ActionsheetDragIndicator,
    ActionsheetDragIndicatorWrapper,
    Badge,
    BadgeText,
    Box,
    Button, ButtonText,
    Divider,
    Heading,
    HStack,
    Icon,
    Image,
    Pressable,
    Spinner,
    Text,
    VStack
} from '@gluestack-ui/themed';
import {
    Car,
    Check,
    FileText,
    Hash,
    ListChecks,
    LogOut,
    Phone,
    ShieldCheck,
    User
} from 'lucide-react-native';

moment.locale('es');

// --- CONSTANTES DE COLOR ---
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";
const COLOR_TEXT_MUTED = "#6E6E73";

// --- FUNCIÓN AUXILIAR DE FECHA/HORA ---
const formatDateTime = (timestamp) => {
    if (!timestamp?.toDate) return '---';
    return moment(timestamp.toDate()).format('lll'); // Formato "16 nov 2025 14:30"
};

// --- NUEVO MODAL DE DETALLES ---
const FreeAccessDetailModal = ({ entry, visible, onClose, onRegisterExit }) => {
    if (!entry) return null;

    const isActivo = entry.status === 'activo';

    const getStatusLabel = (status) => {
        switch (status) {
            case 'pending':
                return 'Pendiente';
            case 'activo':
                return 'Activo';
            default:
                return 'Finalizado';
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'pending':
                return '$warning500';
            case 'activo':
                return '$success600';
            default:
                return '$coolGray500';
        }
    };


    const PhotoItem = ({ label, uri }) => (
        <Box mr="$3">
            <Text size="sm" color="$coolGray500" mb="$2">{label}</Text>
            <Image
                source={{ uri: uri }}
                alt={label}
                w={120}
                h={120}
                rounded="$lg"
                bg="$coolGray200"
            />
        </Box>
    );


    const handleResolveAccess = (entry) => {
        Alert.alert(
            "Resolver acceso",
            "¿Qué deseas hacer con este acceso?",
            [
                {
                    text: "Rechazar",
                    style: "destructive",
                    onPress: () => rejectAccess(entry),
                },
                {
                    text: "Autorizar",
                    onPress: () => authorizeAccess(entry),
                },
                {
                    text: "Cancelar",
                    style: "cancel",
                },
            ]
        );
    };

    const authorizeAccess = async (entry) => {
        try {
            const entryRef = doc(db, 'freeAccess', entry.id);
            await updateDoc(entryRef, {
                status: 'activo',
                entryTime: serverTimestamp()
            });
            onClose();
        } catch (error) {
            Alert.alert("Error", "No se pudo autorizar el acceso.");
        }
    };

    const rejectAccess = async (entry) => {
        try {
            const entryRef = doc(db, 'freeAccess', entry.id);
            await updateDoc(entryRef, {
                status: 'rechazado',
                rejectedAt: serverTimestamp()
            });
            onClose();
        } catch (error) {
            Alert.alert("Error", "No se pudo rechazar el acceso.");
        }
    };


    return (
        <Actionsheet isOpen={visible} onClose={onClose} zIndex={999}>
            <ActionsheetBackdrop />
            <ActionsheetContent bg="$white" zIndex={999} maxHeight="80%">
                <ActionsheetDragIndicatorWrapper><ActionsheetDragIndicator /></ActionsheetDragIndicatorWrapper>
                <ScrollView style={{ width: '100%' }}>
                    <Box p="$6" pt="$2">
                        <VStack space="md">
                            <Heading size="xl" color={COLOR_BASE}>{entry.name}</Heading>
                            <Text size="lg" color={COLOR_TEXT_MUTED} mt="-$2">{entry.company}</Text>
                            <Badge width={100} rounded={20} pl={15} bg={getStatusColor(entry.status)}>
                                <BadgeText color='#fff'>{getStatusLabel(entry.status)}</BadgeText>
                            </Badge>

                            <Divider my="$2" />

                            <VStack space="sm">
                                <Heading size="md" color={COLOR_BASE}>Detalles de la Visita</Heading>
                                <HStack><Icon as={FileText} size="sm" color="$coolGray500" mr="$2" /><Text flex={1} color="$coolGray600"><Text fontWeight="$bold">Motivo:</Text> {entry.reason}</Text></HStack>
                                <HStack><Icon as={Phone} size="sm" color="$coolGray500" mr="$2" /><Text color="$coolGray600"><Text fontWeight="$bold">Teléfono:</Text> {entry.phone || 'N/A'}</Text></HStack>
                                <HStack><Icon as={Badge} size="sm" color="$coolGray500" mr="$2" /><Text color="$coolGray600"><Text fontWeight="$bold">ID:</Text> {entry.identification}</Text></HStack>
                            </VStack>

                            {entry.companionNames && entry.companionNames.length > 0 && (
                                <VStack space="sm">
                                    <Heading size="md" color={COLOR_BASE}>Acompañantes ({entry.numberOfCompanions})</Heading>
                                    {entry.companionNames.map((name, index) => (
                                        <Text key={index} color="$coolGray600">- {name}</Text>
                                    ))}
                                </VStack>
                            )}

                            {(entry.vehiclePlates || entry.vehicleInfo) && (
                                <VStack space="sm">
                                    <Heading size="md" color={COLOR_BASE}>Vehículo</Heading>
                                    <HStack><Icon as={Hash} size="sm" color="$coolGray500" mr="$2" /><Text color="$coolGray600"><Text fontWeight="$bold">Placas:</Text> {entry.vehiclePlates || 'N/A'}</Text></HStack>
                                    <HStack><Icon as={Car} size="sm" color="$coolGray500" mr="$2" /><Text color="$coolGray600"><Text fontWeight="$bold">Info:</Text> {entry.vehicleInfo || 'N/A'}</Text></HStack>
                                </VStack>
                            )}

                            {entry.registersEquipment && (
                                <VStack space="sm">
                                    <Heading size="md" color={COLOR_BASE}>Equipo Registrado</Heading>
                                    <Text color="$coolGray600" fontStyle="italic">{entry.equipmentDetails}</Text>
                                </VStack>
                            )}

                            {(entry.identificationPhotoUrl || entry.vehiclePhotoUrl || entry.equipmentPhotoUrl) && (
                                <VStack space="sm" mt="$2">
                                    <Heading size="md" color={COLOR_BASE}>Fotografías Capturadas</Heading>
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                        <HStack space="md" py="$2">
                                            {entry.identificationPhotoUrl && <PhotoItem label="Identificación" uri={entry.identificationPhotoUrl} />}
                                            {entry.vehiclePhotoUrl && <PhotoItem label="Vehículo" uri={entry.vehiclePhotoUrl} />}
                                            {entry.equipmentPhotoUrl && <PhotoItem label="Equipo" uri={entry.equipmentPhotoUrl} />}
                                        </HStack>
                                    </ScrollView>
                                </VStack>
                            )}

                            <Divider my="$4" />


                            {entry.status === 'pending' && (
                                <Button
                                    action="primary"
                                    variant="solid"
                                    size="lg"
                                    rounded="$lg"
                                    onPress={() => handleResolveAccess(entry)}
                                >
                                    <ButtonText>Resolver acceso</ButtonText>
                                    <Icon as={ShieldCheck} color="#fff" ml="$2" />
                                </Button>
                            )}

                            {isActivo && (
                                <Button action="negative" variant="solid" size="lg" rounded="$lg" onPress={() => onRegisterExit(entry)}>
                                    <ButtonText>Registrar Salida</ButtonText>
                                    <Icon as={LogOut} color="#fff" ml="$2" />
                                </Button>
                            )}
                        </VStack>
                    </Box>
                </ScrollView>
            </ActionsheetContent>
        </Actionsheet>
    );
};

// --- COMPONENTE DE TARJETA DE BITÁCORA (REDISEÑADO) ---
const LogItem = ({ item, onPress }) => {
    const isActivo = item.status === 'activo';
    const getStatusLabel = (status) => {
        switch (status) {
            case 'pending':
                return 'Pendiente';
            case 'activo':
                return 'Activo';
            default:
                return 'Finalizado';
        }
    };


    const getStatusColor = (status) => {
        switch (status) {
            case 'pending':
                return '$warning500';
            case 'activo':
                return '$success600';
            default:
                return '$coolGray500';
        }
    };

    return (
        <Pressable onPress={onPress}>
            <Box bg="$white" rounded="$2xl" p="$4" mb="$4" shadow="1" borderWidth="$1" borderColor={isActivo ? COLOR_BASE : "$coolGray100"}>
                <VStack space="sm">
                    <HStack space="md" alignItems="center">
                        <Icon as={isActivo ? User : Check} size="xl" color={isActivo ? "$green600" : "$coolGray400"} />
                        <VStack flex={1}>
                            <Heading size="md" color={COLOR_BASE}>{item.name}</Heading>
                            <Text size="sm" color="$coolGray500" fontWeight="$medium">{item.company}</Text>
                        </VStack>
                        <Badge rounded={20} bg={getStatusColor(item.status)}>
                            <BadgeText color="#fff">{getStatusLabel(item.status)}</BadgeText>
                        </Badge>
                    </HStack>
                    <Divider />
                    <HStack justifyContent="space-between">
                        <VStack>
                            <Text size="xs" color="$coolGray400">Entrada:</Text>
                            <Text size="sm" fontWeight="$medium">{formatDateTime(item.entryTime)}</Text>
                        </VStack>
                        <VStack alignItems="flex-end">
                            <Text size="xs" color="$coolGray400">Salida:</Text>
                            <Text size="sm" fontWeight="$medium">{formatDateTime(item.exitTime)}</Text>
                        </VStack>
                    </HStack>
                </VStack>
            </Box>
        </Pressable>
    );
};

export default function BitacoraAccesoLibre() {
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);

    // --- NUEVO ESTADO PARA EL MODAL ---
    const [selectedEntry, setSelectedEntry] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    useFocusEffect(useCallback(() => {
        const startOfDay = moment().startOf('day').toDate();
        const q = query(
            collection(db, 'freeAccess'),
            where('entryTime', '>=', startOfDay),
            orderBy('entryTime', 'desc')
        );

        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const entriesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setEntries(entriesData);
            setLoading(false);
        }, (error) => {
            console.error("Error al obtener bitácora:", error);
            Alert.alert("Error", "No se pudo cargar la bitácora.");
            setLoading(false);
        });

        return () => unsubscribe();
    }, []));




    const handleRegisterExit = (entry) => {
        Alert.alert(
            "Confirmar Salida",
            `¿Confirmas la salida de ${entry.name} (${entry.company})?`,
            [
                { text: "Cancelar", style: "cancel" },
                {
                    text: "Sí, Registrar Salida",
                    onPress: async () => {
                        try {
                            const entryRef = doc(db, 'freeAccess', entry.id);
                            await updateDoc(entryRef, {
                                status: 'finalizado',
                                exitTime: serverTimestamp()
                            });
                            setIsModalOpen(false); // Cerrar el modal
                        } catch (error) {
                            Alert.alert("Error", "No se pudo registrar la salida.");
                        }
                    }
                }
            ]
        );
    };

    // --- NUEVAS FUNCIONES PARA MANEJAR EL MODAL ---
    const handleItemPress = (item) => {
        setSelectedEntry(item);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setSelectedEntry(null);
    };

    const renderLogItem = useCallback(({ item }) => (
        <LogItem item={item} onPress={() => handleItemPress(item)} />
    ), [handleItemPress]);

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            {loading ? (
                <Box flex={1} justifyContent="center" alignItems="center">
                    <Spinner size="large" color={COLOR_BASE} />
                </Box>
            ) : (
                <FlatList
                    data={entries}
                    renderItem={renderLogItem}
                    keyExtractor={item => item.id}
                    ListHeaderComponent={
                        <Box px="$6" pt="$2" pb="$4">
                            <Text color={COLOR_TEXT_MUTED}>Mostrando registros de hoy.</Text>
                        </Box>
                    }
                    ListEmptyComponent={
                        <Box bg="$white" rounded="$2xl" p="$8" m="$4" alignItems="center">
                            <Icon as={ListChecks} size="xl" color="$coolGray300" />
                            <Heading size="md" mt="$4">Sin Registros Hoy</Heading>
                            <Text textAlign="center" mt="$2" color={COLOR_TEXT_MUTED}>
                                No se han registrado accesos libres el día de hoy.
                            </Text>
                        </Box>
                    }
                    contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
                    showsVerticalScrollIndicator={false}
                />
            )}

            <FreeAccessDetailModal
                visible={isModalOpen}
                onClose={handleCloseModal}
                entry={selectedEntry}
                onRegisterExit={handleRegisterExit}
            />
        </SafeAreaView>
    );
}