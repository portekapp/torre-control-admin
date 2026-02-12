import { auth, db } from '@/app/utils/firebaseClient';
import { useFocusEffect } from 'expo-router';
import { addDoc, collection, getDocs, query, serverTimestamp, where } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Keyboard, KeyboardAvoidingView, Platform, ScrollView, TouchableWithoutFeedback } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Box,
    Button,
    ButtonGroup,
    ButtonSpinner,
    ButtonText,
    FormControl, FormControlLabel,
    FormControlLabelText,
    Heading,
    HStack,
    Icon,
    Input, InputField,
    Pressable,
    Select, SelectBackdrop,
    SelectContent, SelectDragIndicator, SelectDragIndicatorWrapper,
    SelectInput, SelectItem, SelectPortal, SelectTrigger,
    Spinner,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { ArrowLeft, Bike, CalendarDays, Car, ChevronDown, Clock, Footprints, Hash, Phone, Search, User, UserCircle } from 'lucide-react-native';

// --- IMPORTACIONES PARA PICKERS ---
import { useAuth } from '@/app/context/AuthContext';
import DateTimePickerModal from "react-native-modal-datetime-picker";

// --- CONSTANTES DE COLOR Y DATOS ---
const COLOR_BASE = "#05261A"; // Verde Oscuro
const COLOR_ACCENT = "#E0F252"; // Verde Fosforescente
const COLOR_TEXT_MUTED = "#6E6E73";

const VEHICLE_COLORS = ['Blanco', 'Negro', 'Gris', 'Rojo', 'Azul', 'Verde', 'Plateado', 'Otro'];
const ENTRY_METHODS = [
    { label: 'Automóvil', value: 'Automóvil', icon: Car },
    { label: 'Motocicleta', value: 'Motocicleta', icon: Bike },
    { label: 'Carrito de Golf', value: 'Carrito de Golf', icon: Car },
    { label: 'A pie (Peatón)', value: 'Peatón', icon: Footprints },
    { label: 'Otro', value: 'Otro', icon: Car },
];


// --- COMPONENTE DE INPUT DE FECHA/HORA (EL QUE TE GUSTÓ) ---
const DateTimeInput = ({ label, date, onDatePress, onTimePress }) => (
    <FormControl mb="$4">
        <FormControlLabel mb="$2"><FormControlLabelText color="$coolGray800">{label}</FormControlLabelText></FormControlLabel>
        <HStack space="md">
            <Pressable flex={1} onPress={onDatePress}>
                <HStack bg="$white" borderWidth="$1" borderColor="$coolGray200" rounded="$lg" p="$3" alignItems="center" justifyContent="space-between">
                    <Text color="$coolGray800" fontWeight="$medium">{moment(date).format('ddd, D MMM')}</Text>
                    <Icon as={CalendarDays} size="sm" color="$coolGray500" />
                </HStack>
            </Pressable>
            <Pressable flex={1} onPress={onTimePress}>
                <HStack bg="$white" borderWidth="$1" borderColor="$coolGray200" rounded="$lg" p="$3" alignItems="center" justifyContent="space-between">
                    <Text color="$coolGray800" fontWeight="$medium">{moment(date).format('LT')}</Text>
                    <Icon as={Clock} size="sm" color="$coolGray500" />
                </HStack>
            </Pressable>
        </HStack>
    </FormControl>
);

export default function RegistroManualScreen() {
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(true);

    // Estados para el Paso 1
    const [searchQuery, setSearchQuery] = useState('');
    const [allColonos, setAllColonos] = useState([]);
    const [filteredColonos, setFilteredColonos] = useState([]);
    const [selectedColono, setSelectedColono] = useState(null);

    // Estados para el Formulario Completo (Paso 2)
    const [visitorName, setVisitorName] = useState('');
    const [visitorPhone, setVisitorPhone] = useState('');
    const [visitType, setVisitType] = useState('Personal');
    const [visitStartDate, setVisitStartDate] = useState(new Date());
    const [visitEndDate, setVisitEndDate] = useState(new Date(Date.now() + 2 * 60 * 60 * 1000));

    // --- ESTADOS DE VEHÍCULO ACTUALIZADOS ---
    const [vehiclePlates, setVehiclePlates] = useState('');
    const [vehicleType, setVehicleType] = useState(ENTRY_METHODS[0].value); // Por defecto: Automóvil
    const [vehicleColor, setVehicleColor] = useState('');

    // Estados de los pickers
    const [isPickerVisible, setIsPickerVisible] = useState(false);
    const [pickerConfig, setPickerConfig] = useState({ mode: 'date', target: 'start' });

    const { userData } = useAuth();

    const fetchAllColonos = async () => {
        setLoading(true);
        try {
            // Aseguramos que tengamos el ID del fraccionamiento base
            const currentFraccId = userData?.fraccionamientoId;

            if (!currentFraccId) {
                console.warn("No se identificó el fraccionamiento del usuario.");
                setLoading(false);
                return;
            }

            // 1. Identificar IDs de interés: El actual + sus hijos
            let targetIds = [currentFraccId];

            // Buscar si hay sub-fraccionamientos ligados a este (donde el padre sea el actual)
            const subFraccQuery = query(
                collection(db, 'fraccionamientos'),
                where('parentFraccionamientoId', '==', currentFraccId)
            );

            const subFraccSnapshot = await getDocs(subFraccQuery);
            subFraccSnapshot.forEach(doc => {
                targetIds.push(doc.id);
            });

            // 2. Traer colonos que pertenezcan a cualquiera de esos IDs
            // Nota: El operador 'in' soporta hasta 10 valores (o 30 en versiones nuevas)
            const q = query(
                collection(db, 'users'),
                where('role', '==', 'colono'),
                where('fraccionamientoId', 'in', targetIds)
            );

            const querySnapshot = await getDocs(q);
            const colonosData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            setAllColonos(colonosData);
            setFilteredColonos(colonosData);

        } catch (error) {
            console.error("Error al cargar colonos:", error);
            Alert.alert("Error", "No se pudo cargar la lista de colonos.");
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(useCallback(() => { fetchAllColonos(); }, []));

    useEffect(() => {
        if (searchQuery.trim() === '') {
            setFilteredColonos(allColonos);
        } else {
            const lowercasedQuery = searchQuery.toLowerCase();
            const filtered = allColonos.filter(colono =>
                colono.name?.toLowerCase().includes(lowercasedQuery) ||
                (colono.houseNumbers && colono.houseNumbers.join(' ').toLowerCase().includes(lowercasedQuery))
            );
            setFilteredColonos(filtered);
        }
    }, [searchQuery, allColonos]);

    const handleSelectColono = (colono) => {
        setSelectedColono(colono);
        setStep(2);
    };

    const handleSendRequest = async () => {
        // --- VALIDACIONES DE REQUERIMIENTOS ---
        if (!visitorName.trim()) {
            Alert.alert("Dato Requerido", "El nombre del visitante es obligatorio.");
            return;
        }

        // Reglas de validación condicional del vehículo
        const requiresPlate = vehicleType === 'Automóvil' || vehicleType === 'Motocicleta' || vehicleType === 'Otro';

        if (requiresPlate) {
            if (!vehiclePlates.trim() || vehiclePlates.trim().length < 4) {
                Alert.alert("Dato Requerido", `Para ${vehicleType}, las placas son obligatorias.`);
                return;
            }
        }

        // El color es obligatorio si trae vehículo (cualquiera menos Peatón)
        if (vehicleType !== 'Peatón' && !vehicleColor.trim()) {
            Alert.alert("Dato Requerido", "El color del vehículo es obligatorio.");
            return;
        }
        // --- FIN DE VALIDACIONES ---

        setLoading(true);
        try {
            const visit = await addDoc(collection(db, 'visits'), {
                colonoId: selectedColono.id,
                propertyAddress: selectedColono.houseNumbers[0], // Asumimos la primera propiedad
                propertyId: selectedColono.propertyIds[0],
                status: 'pending_approval',
                createdAt: serverTimestamp(),
                createdBy: 'guardia_manual',
                guardId: auth.currentUser.uid,
                fraccionamientoId: userData.fraccionamientoId,
                visitorName: visitorName.trim(),
                visitorPhone: visitorPhone.trim(),
                visitType: visitType,
                visitDate: visitStartDate,
                visitStartDate: visitStartDate,
                visitEndDate: visitEndDate,
                // Lógica de vehículo ajustada
                entryMethod: vehicleType,
                vehicle: vehicleType !== 'Peatón' ? {
                    plates: vehiclePlates.toUpperCase(),
                    type: vehicleType,
                    color: vehicleColor,
                } : null,
            });


            await sendNotification(selectedColono.pushToken, visit.id)

            Alert.alert("Solicitud Enviada", `Se ha notificado a ${selectedColono.name} para que autorice el acceso.`);
            resetForm();

        } catch (error) {
            console.error("Error al enviar solicitud:", error);
            Alert.alert("Error", "No se pudo enviar la solicitud de visita.");
        } finally {
            setLoading(false);
        }
    };



    const sendNotification = async (pushToken, visitId) => {


        const message = {
            to: pushToken,
            sound: 'default',
            title: '🔔 ¡Solicitud de Visita Pendiente!',
            body: `${selectedColono.name} (${visitorName || 'a pie'}) desea entrar a ${selectedColono.houseNumbers[0]}.`,

            // 👇👇 ESTO ES LO QUE ACTIVA LOS BOTONES
            categoryId: 'VISIT_APPROVAL',          // Android
            categoryIdentifier: 'VISIT_APPROVAL',  // iOS

            data: {
                visitId,
                action: 'approval_request',
                name: visitorName.trim(),
                address: selectedColono.houseNumbers[0]
            }
        };

        await fetch('https://exp.host/--/api/v2/push/send', {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Accept-encoding': 'gzip, deflate',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(message),
        });
    };
    const showPicker = (target, mode) => {
        setPickerConfig({ target, mode });
        setIsPickerVisible(true);
    };
    const hidePicker = () => setIsPickerVisible(false);
    const handleConfirmPicker = (selectedDate) => {
        hidePicker();
        if (selectedDate) {
            if (pickerConfig.target === 'start') {
                setVisitStartDate(selectedDate);
                if (selectedDate > visitEndDate) {
                    setVisitEndDate(new Date(selectedDate.getTime() + 60 * 60 * 1000));
                }
            } else {
                setVisitEndDate(selectedDate);
            }
        }
    };

    const handlePhoneInputChange = (text) => {
        // Limpieza: Solo permitir números (max 10)
        const value = text.replace(/[^0-9]/g, '');
        if (value.length <= 10) setVisitorPhone(value);
    };


    const resetForm = () => {
        setStep(1);
        setSearchQuery('');
        setSelectedColono(null);
        setVisitorName('');
        setVisitorPhone('');
        setVisitType('Personal');
        setVisitStartDate(new Date());
        setVisitEndDate(new Date(Date.now() + 2 * 60 * 60 * 1000));
        setVehiclePlates('');
        setVehicleType(ENTRY_METHODS[0].value);
        setVehicleColor('');
        setLoading(false);
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <Box p="$6">
                <Heading size="3xl" color={COLOR_BASE}>Registro Manual</Heading>
            </Box>

            {step === 1 && (
                <VStack flex={1} px="$6">
                    <Heading size="lg" mb="$4" color={COLOR_TEXT_MUTED}>Paso 1: Selecciona al Colono</Heading>
                    <Input variant="rounded" size="lg" mb="$4" bg="$white" shadow="1">
                        <Icon as={Search} size="md" color="$coolGray400" ml="$3" />
                        <InputField
                            placeholder="Buscar por nombre o casa..."
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                    </Input>

                    {loading ? (
                        <Box flex={1} justifyContent="center" alignItems="center"><Spinner size="large" color={COLOR_BASE} /></Box>
                    ) : (
                        <FlatList
                            data={filteredColonos}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => (
                                <Pressable onPress={() => handleSelectColono(item)}>
                                    <HStack bg="$white" p="$4" rounded="$lg" alignItems="center" space="md" mb="$3" shadow="1" borderWidth="$1" borderColor="$coolGray100">
                                        <Icon as={UserCircle} size="xl" color={COLOR_BASE} />
                                        <VStack flex={1}>
                                            <Text fontWeight="$bold" color={COLOR_BASE}>{item.name}</Text>
                                            <Text size="sm" color={COLOR_TEXT_MUTED}>
                                                {item.houseNumbers?.join(', ') || 'Sin propiedad'}
                                            </Text>
                                        </VStack>
                                    </HStack>
                                </Pressable>
                            )}
                            ListEmptyComponent={
                                <Text textAlign="center" mt="$4" color="$coolGray500">No se encontraron colonos.</Text>
                            }
                            keyboardShouldPersistTaps="handled"
                        />
                    )}
                </VStack>
            )}

            {step === 2 && selectedColono && (
                <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 0 }} keyboardShouldPersistTaps="handled">
                            <Pressable onPress={resetForm} mb="$4">
                                <HStack alignItems="center" space="sm">
                                    <Icon as={ArrowLeft} size="md" color={COLOR_BASE} />
                                    <Text color={COLOR_BASE} fontWeight="$medium">Seleccionar otro colono</Text>
                                </HStack>
                            </Pressable>

                            <Box bg={COLOR_BASE} p="$4" rounded="$lg" mb="$6">
                                <Text color={COLOR_ACCENT} size="sm">Solicitud para:</Text>
                                <Heading color="$white">{selectedColono.name}</Heading>
                                <Text color="$white" size="md">{selectedColono.houseNumbers?.join(', ')}</Text>
                            </Box>

                            <VStack space="lg">
                                <Heading size="xl" color={COLOR_BASE}>Datos del Visitante</Heading>
                                <FormControl isRequired={true}>
                                    <FormControlLabel mb="$1"><FormControlLabelText>Nombre del visitante *</FormControlLabelText></FormControlLabel>
                                    <Input variant="underlined" size="md">
                                        <Icon as={User} size="md" color="$coolGray400" mr="$3" />
                                        <InputField placeholder="Nombre completo" value={visitorName} onChangeText={setVisitorName} />
                                    </Input>
                                </FormControl>
                                <FormControl>
                                    <FormControlLabel mb="$1"><FormControlLabelText>Teléfono </FormControlLabelText></FormControlLabel>
                                    <Input variant="underlined" size="md">
                                        <Icon as={Phone} size="md" color="$coolGray400" mr="$3" />
                                        <InputField
                                            placeholder="Número de contacto"
                                            value={visitorPhone}
                                            onChangeText={handlePhoneInputChange}
                                            keyboardType="number-pad"
                                            maxLength={10}
                                        />
                                    </Input>
                                </FormControl>
                                <FormControl mt="$4">
                                    <FormControlLabel mb="$2"><FormControlLabelText>Tipo de Visita</FormControlLabelText></FormControlLabel>
                                    <ButtonGroup isAttached>
                                        {['Personal', 'Servicio', 'Delivery'].map(type => (
                                            <Button
                                                key={type}
                                                flex={1}
                                                variant={visitType === type ? 'solid' : 'outline'}
                                                action={visitType === type ? 'primary' : 'secondary'}
                                                bg={visitType === type ? COLOR_BASE : 'transparent'}
                                                borderColor={visitType === type ? COLOR_BASE : '$coolGray300'}
                                                onPress={() => setVisitType(type)}
                                            >
                                                <ButtonText color={visitType === type ? COLOR_ACCENT : COLOR_BASE}>{type}</ButtonText>
                                            </Button>
                                        ))}
                                    </ButtonGroup>
                                </FormControl>

                                <DateTimeInput label="Inicio de la visita" date={visitStartDate} onDatePress={() => showPicker('start', 'date')} onTimePress={() => showPicker('start', 'time')} />
                                <DateTimeInput label="Fin de la visita" date={visitEndDate} onDatePress={() => showPicker('end', 'date')} onTimePress={() => showPicker('end', 'time')} />

                                <Heading size="xl" color={COLOR_BASE} mt="$4">Vehículo</Heading>

                                {/* SELECTOR DE TIPO DE VEHÍCULO */}
                                <FormControl>
                                    <FormControlLabel mb="$1"><FormControlLabelText>Método de Entrada *</FormControlLabelText></FormControlLabel>
                                    <Select selectedValue={vehicleType} onValueChange={setVehicleType}>
                                        <SelectTrigger variant="outline" size="md" bg="$white" borderColor="$coolGray300">
                                            <Icon as={Car} size="md" color={COLOR_BASE} mr="$3" />
                                            <SelectInput placeholder="Selecciona..." />
                                            <Icon as={ChevronDown} size="md" color="$coolGray400" mr="$3" />
                                        </SelectTrigger>
                                        <SelectPortal>
                                            <SelectBackdrop />
                                            <SelectContent>
                                                <SelectDragIndicatorWrapper><SelectDragIndicator /></SelectDragIndicatorWrapper>
                                                {ENTRY_METHODS.map(method => (
                                                    <SelectItem key={method.value} label={method.label} value={method.value} />
                                                ))}
                                            </SelectContent>
                                        </SelectPortal>
                                    </Select>
                                </FormControl>

                                {/* CAMPOS CONDICIONALES */}
                                {vehicleType !== 'Peatón' && (
                                    <VStack space="md">
                                        <FormControl isRequired={vehicleType !== 'Peatón'}>
                                            <FormControlLabel mb="$1"><FormControlLabelText>Placas *</FormControlLabelText></FormControlLabel>
                                            <Input variant="underlined" size="md">
                                                <Icon as={Hash} size="md" color="$coolGray400" mr="$3" />
                                                <InputField placeholder="ABC-123" value={vehiclePlates} onChangeText={setVehiclePlates} autoCapitalize="characters" />
                                            </Input>
                                        </FormControl>
                                        <FormControl isRequired={vehicleType !== 'Peatón'}>
                                            <FormControlLabel mb="$1"><FormControlLabelText>Color *</FormControlLabelText></FormControlLabel>
                                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                                <HStack space="sm">
                                                    {VEHICLE_COLORS.map(color => (
                                                        <Button
                                                            key={color}
                                                            variant={vehicleColor === color ? 'solid' : 'outline'}
                                                            action={vehicleColor === color ? 'primary' : 'secondary'}
                                                            bg={vehicleColor === color ? COLOR_BASE : 'transparent'}
                                                            borderColor={vehicleColor === color ? COLOR_BASE : '$coolGray300'}
                                                            onPress={() => setVehicleColor(color)}
                                                            size="sm"
                                                        >
                                                            <ButtonText color={vehicleColor === color ? COLOR_ACCENT : COLOR_BASE}>{color}</ButtonText>
                                                        </Button>
                                                    ))}
                                                </HStack>
                                            </ScrollView>
                                        </FormControl>
                                        {/* TIPO EXTRA SOLO PARA 'OTRO' */}
                                        {vehicleType === 'Otro' && (
                                            <FormControl isRequired={true}>
                                                <FormControlLabel mb="$1"><FormControlLabelText>Detalle Tipo *</FormControlLabelText></FormControlLabel>
                                                <Input variant="underlined" size="md">
                                                    <InputField placeholder="Especifica el tipo de vehículo" value={vehicleType} onChangeText={setVehicleType} />
                                                </Input>
                                            </FormControl>
                                        )}
                                    </VStack>
                                )}
                            </VStack>

                            <Button size="lg" bg={COLOR_BASE} mt="$10" mb="$6" onPress={handleSendRequest} isDisabled={loading}>
                                {loading && <ButtonSpinner color={COLOR_ACCENT} />}
                                <ButtonText color={COLOR_ACCENT}>{loading ? "Enviando..." : "Enviar Solicitud de Acceso"}</ButtonText>
                            </Button>
                        </ScrollView>
                    </TouchableWithoutFeedback>
                </KeyboardAvoidingView>
            )}

            <DateTimePickerModal
                isVisible={isPickerVisible}
                mode={pickerConfig.mode}
                date={pickerConfig.target === 'start' ? visitStartDate : visitEndDate}
                onConfirm={handleConfirmPicker}
                onCancel={hidePicker}
                minimumDate={pickerConfig.target === 'end' ? visitStartDate : new Date()}
                confirmTextIOS="Confirmar"
                cancelTextIOS="Cancelar"
            />
        </SafeAreaView>
    );
}