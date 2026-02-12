import { auth, db, storage } from '@/app/utils/firebaseClient';
import { useRouter } from 'expo-router';
import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, where } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import moment from 'moment';
import 'moment/locale/es';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, Keyboard, KeyboardAvoidingView, Platform, ScrollView, TouchableWithoutFeedback } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Box,
    Button,
    ButtonGroup,
    ButtonIcon,
    ButtonSpinner,
    ButtonText,
    Divider,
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
    Switch,
    Text,
    VStack
} from '@gluestack-ui/themed';
import {
    Bike,
    Building, CalendarDays,
    Camera,
    Car,
    Check,
    ChevronDown, Clock,
    Download,
    Footprints,
    Hash,
    Phone,
    Repeat,
    Share2,
    User, Users
} from 'lucide-react-native';

// --- IMPORTACIONES PARA QR Y PICKERS ---
import { useAuth } from '@/app/context/AuthContext';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import DateTimePickerModal from "react-native-modal-datetime-picker";
import QRCode from 'react-native-qrcode-svg';
import ViewShot from 'react-native-view-shot';
moment.locale('es');

// --- CONSTANTES DE DISEÑO Y DATOS ---
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";
const TEXT_COLOR_SECONDARY = '#6E6E73';
const VEHICLE_COLORS = ['Blanco', 'Negro', 'Gris', 'Rojo', 'Azul', 'Verde', 'Plateado', 'Otro'];
const ENTRY_METHODS = [
    { label: 'Automóvil', value: 'Automóvil', icon: Car },
    { label: 'Motocicleta', value: 'Motocicleta', icon: Bike },
    { label: 'A pie (Peatón)', value: 'Peatón', icon: Footprints },
    { label: 'Carrito de Golf', value: 'Carrito de Golf', icon: Car },
];
const DAYS_OF_WEEK = [
    { id: 1, label: 'L' }, { id: 2, label: 'M' }, { id: 3, label: 'M' },
    { id: 4, label: 'J' }, { id: 5, label: 'V' }, { id: 6, label: 'S' }, { id: 0, label: 'D' }
];

// --- COMPONENTE DE INPUT DE FECHA/HORA ---
const DateTimeInput = ({ label, date, onDatePress, onTimePress, disabled }) => (
    <FormControl mb="$4" opacity={disabled ? 0.5 : 1}>
        <FormControlLabel mb="$2"><FormControlLabelText>{label}</FormControlLabelText></FormControlLabel>
        <HStack space="md">
            <Pressable flex={1} onPress={disabled ? null : onDatePress}>
                <HStack bg="$coolGray50" borderWidth="$1" borderColor="$coolGray200" rounded="$lg" p="$3" alignItems="center" justifyContent="space-between">
                    <Text color="$coolGray800" fontWeight="$medium">{moment(date).format('ddd, D MMM')}</Text>
                    <Icon as={CalendarDays} size="sm" color="$coolGray500" />
                </HStack>
            </Pressable>
            <Pressable flex={1} onPress={disabled ? null : onTimePress}>
                <HStack bg="$coolGray50" borderWidth="$1" borderColor="$coolGray200" rounded="$lg" p="$3" alignItems="center" justifyContent="space-between">
                    <Text color="$coolGray800" fontWeight="$medium">{moment(date).format('LT')}</Text>
                    <Icon as={Clock} size="sm" color="$coolGray500" />
                </HStack>
            </Pressable>
        </HStack>
    </FormControl>
);

export default function RegistrarVisitaScreen() {
    const router = useRouter();
    const qrCodeRef = useRef();

    const { userData } = useAuth();
    // --- ESTADOS DEL FORMULARIO ---
    const [visitorName, setVisitorName] = useState('');
    const [visitorPhone, setVisitorPhone] = useState('');
    const [visitType, setVisitType] = useState('Personal');
    const [visitStartDate, setVisitStartDate] = useState(new Date());
    const [visitEndDate, setVisitEndDate] = useState(new Date(Date.now() + 2 * 60 * 60 * 1000));

    // Estados de Propiedad
    const [colonoProfile, setColonoProfile] = useState(null);
    const [colonoProperties, setColonoProperties] = useState([]);
    const [selectedPropertyId, setSelectedPropertyId] = useState(null);

    // Estados de Vehículo y Entrada
    const [entryMethod, setEntryMethod] = useState('Automóvil');
    const [vehiclePlates, setVehiclePlates] = useState('');
    const [vehicleColor, setVehicleColor] = useState('');

    // Estados de Acompañantes (Solo para Social)
    const [numberOfCompanions, setNumberOfCompanions] = useState('');
    const [companionNames, setCompanionNames] = useState([]);

    // --- NUEVOS ESTADOS PARA RECURRENCIA ---
    const [isRecurring, setIsRecurring] = useState(false);
    const [freeAccess, setFreeAccess] = useState(false);
    const [recurringDays, setRecurringDays] = useState([]);
    // Horarios específicos para recurrencia (usamos strings HH:mm para simplificar)
    const [recurringStartTime, setRecurringStartTime] = useState(moment().set({ hour: 8, minute: 0 }).toDate());
    const [recurringEndTime, setRecurringEndTime] = useState(moment().set({ hour: 18, minute: 0 }).toDate());
    const [visitorPhoto, setVisitorPhoto] = useState(null);

    // Estados de UI/UX
    const [isPickerVisible, setIsPickerVisible] = useState(false);
    const [pickerConfig, setPickerConfig] = useState({ mode: 'date', target: 'start' }); // target: 'start', 'end', 'recStart', 'recEnd'
    const [qrId, setQrId] = useState(null);
    const [generatedVisitInfo, setGeneratedVisitInfo] = useState(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [loadingProperties, setLoadingProperties] = useState(true);

    const generateUniqueId = () => `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`;
    const hidePicker = () => {
        setIsPickerVisible(false);
    };
    const resetForm = () => {
        setVisitorName('');
        setVisitorPhone('');
        setVisitType('Personal');
        setVisitStartDate(new Date());
        setVisitEndDate(new Date(Date.now() + 2 * 60 * 60 * 1000));
        setEntryMethod('Automóvil');
        setVehiclePlates('');
        setVehicleColor('');
        setNumberOfCompanions('');
        setCompanionNames([]);
        setIsRecurring(false);
        setFreeAccess(false);
        setRecurringDays([]);
        setVisitorPhoto(null);
        setSelectedPropertyId(colonoProperties.length > 0 ? colonoProperties[0].id : null);
        setQrId(null);
        setGeneratedVisitInfo(null);
        setIsGenerating(false);
    };

    const handleDone = () => {
        resetForm();
        router.push('/colono/visitas');
    };

    useEffect(() => {
        const fetchColonoDataAndProperties = async () => {
            setLoadingProperties(true);
            try {
                const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
                if (!userDoc.exists()) throw new Error("Usuario no encontrado");

                setColonoProfile(userDoc.data());
                const userPropertyIds = userDoc.data().propertyIds || [];

                if (userPropertyIds.length > 0) {
                    const q = query(collection(db, 'properties'), where('__name__', 'in', userPropertyIds));
                    const querySnapshot = await getDocs(q);
                    const props = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                    setColonoProperties(props);
                    if (props.length === 1) {
                        setSelectedPropertyId(props[0].id);
                    }
                }
            } catch (error) {
                console.error("Error fetching properties:", error);
            } finally {
                setLoadingProperties(false);
            }
        };
        fetchColonoDataAndProperties();
    }, []);

    // --- MANEJO DE FOTO RECURRENTE ---
    const handlePhotoPick = async () => {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permiso denegado', 'Se necesita acceso a la cámara para la foto de la visita recurrente.');
            return;
        }

        Alert.alert(
            "Foto de Visitante",
            "Selecciona una opción",
            [
                {
                    text: "Tomar Foto",
                    onPress: async () => {
                        let result = await ImagePicker.launchCameraAsync({
                            allowsEditing: true,
                            aspect: [1, 1],
                            quality: 0.5,
                        });
                        if (!result.canceled) setVisitorPhoto(result.assets[0].uri);
                    }
                },
                {
                    text: "Galería",
                    onPress: async () => {
                        let result = await ImagePicker.launchImageLibraryAsync({
                            mediaTypes: ImagePicker.MediaTypeOptions.Images,
                            allowsEditing: true,
                            aspect: [1, 1],
                            quality: 0.5,
                        });
                        if (!result.canceled) setVisitorPhoto(result.assets[0].uri);
                    }
                },
                { text: "Cancelar", style: "cancel" }
            ]
        );
    };

    const uploadImageAsync = async (uri) => {
        const response = await fetch(uri);
        const blob = await response.blob();
        const storageRef = ref(storage, `visitor_photos/${auth.currentUser.uid}/${Date.now()}`);
        await uploadBytes(storageRef, blob);
        return await getDownloadURL(storageRef);
    };

    // --- MANEJO DE ACOMPAÑANTES ---
    const handleCompanionCountChange = (text) => {
        const numericValue = text.replace(/[^0-9]/g, '');
        const count = parseInt(numericValue) || 0;
        setNumberOfCompanions(numericValue);

        const newNames = [...companionNames];
        if (count > newNames.length) {
            newNames.push(...Array(count - newNames.length).fill(''));
        } else if (count < newNames.length) {
            newNames.length = count;
        }
        setCompanionNames(newNames);
    };

    const handleCompanionNameChange = (text, index) => {
        const newNames = [...companionNames];
        newNames[index] = text;
        setCompanionNames(newNames);
    };

    const handlePhoneChange = (text) => {
        setVisitorPhone(text.replace(/[^0-9]/g, ''));
    };

    const toggleDay = (dayId) => {
        if (recurringDays.includes(dayId)) {
            setRecurringDays(recurringDays.filter(id => id !== dayId));
        } else {
            setRecurringDays([...recurringDays, dayId]);
        }
    };

    // --- VALIDACIÓN Y REGISTRO ---
    const handleRegisterVisit = async () => {
        // 1. Validaciones Básicas
        if (!visitorName.trim()) {
            Alert.alert("Faltan Datos", "El nombre del visitante es obligatorio.");
            return;
        }
        // 2. Validaciones tel
        if (!visitorPhone) {
            Alert.alert("Faltan Datos", "El teléfono del visitante es obligatorio.");
            return;
        }


        if (!selectedPropertyId) {
            Alert.alert("Faltan Datos", "Debes seleccionar una propiedad.");
            return;
        }

        // 2. Validación de Vehículo (Si no es Peatón)
        if (entryMethod !== 'Peatón') {
            if (!vehiclePlates.trim() || !vehicleColor) {
                Alert.alert(
                    "Información de Vehículo Requerida",
                    "Al ingresar en vehículo, es obligatorio registrar las placas y el color."
                );
                return;
            }
        }

        // 3. Validación de Acompañantes (Si es Social)
        if (visitType === 'Social' && numberOfCompanions > 0) {
            const hasEmptyNames = companionNames.some(name => !name.trim());
            if (hasEmptyNames) {
                Alert.alert("Faltan Nombres", "Por favor ingresa el nombre de todos los acompañantes.");
                return;
            }
        }

        // 4. Validación de Recurrencia
        if (isRecurring) {
            if (!visitorPhoto) {
                Alert.alert("Foto Requerida", "Para visitas recurrentes, es obligatorio agregar una foto del visitante.");
                return;
            }
            if (!freeAccess && recurringDays.length === 0) {
                Alert.alert("Horario Requerido", "Debes seleccionar al menos un día para la visita recurrente o activar Acceso Libre.");
                return;
            }
        }

        setIsGenerating(true);
        try {
            const newQrId = generateUniqueId();
            const selectedProp = colonoProperties.find(p => p.id === selectedPropertyId);

            let uploadedPhotoUrl = null;
            if (isRecurring && visitorPhoto) {
                uploadedPhotoUrl = await uploadImageAsync(visitorPhoto);
            }

            const visitData = {
                colonoId: auth.currentUser.uid,
                visitorName: visitorName.trim(),
                fraccionamientoId: userData.fraccionamientoId,
                visitorPhone: visitorPhone.trim(),
                visitType: visitType,
                propertyId: selectedPropertyId,
                propertyAddress: selectedProp.address,
                visitDate: visitStartDate,
                visitStartDate: visitStartDate,
                visitEndDate: visitEndDate,
                qrId: newQrId,
                status: 'active',
                track: "out",
                createdAt: serverTimestamp(),
                // Nuevos Campos
                entryMethod: entryMethod,
                vehicle: entryMethod !== 'Peatón' ? {
                    type: entryMethod,
                    plates: vehiclePlates.toUpperCase(),
                    color: vehicleColor
                } : null,
                companions: visitType === 'Social' ? companionNames : [],
                // Campos de Recurrencia
                isRecurring: isRecurring,
                visitorPhotoUrl: uploadedPhotoUrl,
                freeAccess: isRecurring ? freeAccess : false,
                recurringSchedule: isRecurring && !freeAccess ? {
                    days: recurringDays,
                    startTime: moment(recurringStartTime).format('HH:mm'),
                    endTime: moment(recurringEndTime).format('HH:mm')
                } : null
            };

            await addDoc(collection(db, 'visits'), visitData);

            setGeneratedVisitInfo({
                ...visitData,
                colonoName: colonoProfile.name || auth.currentUser.email
            });
            setQrId(newQrId);

        } catch (error) {
            console.error("Error al registrar:", error);
            Alert.alert("Error", "Ocurrió un problema al registrar la visita.");
        } finally {
            setIsGenerating(false);
        }
    };

    // --- LÓGICA DE QR (Compartir/Guardar) ---
    const onSaveImageAsync = async () => {
        if (!qrCodeRef.current) return;
        try {
            const { status } = await MediaLibrary.requestPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert("Permiso denegado", "Se necesita permiso para guardar en la galería.");
                return;
            }
            const uri = await qrCodeRef.current.capture();
            await MediaLibrary.saveToLibraryAsync(uri);
            Alert.alert("¡Guardado!", "El Pase de Visita se ha guardado en tu galería.");
        } catch (e) {
            Alert.alert("Error", "No se pudo guardar la imagen.");
        }
    };

    const onShareAsync = async () => {
        if (!qrCodeRef.current || !generatedVisitInfo) return;
        try {
            const uri = await qrCodeRef.current.capture();
            if (!(await Sharing.isAvailableAsync())) {
                Alert.alert("No disponible", "La función de compartir no está disponible.");
                return;
            }
            const message = `
¡Hola ${generatedVisitInfo.visitorName}!
Aquí tienes tu pase de acceso para visitarme en *${generatedVisitInfo.propertyAddress}*.

*Instrucciones:*
1. Guarda esta imagen.
2. Preséntala en la caseta de seguridad.
3. El guardia escaneará el código para tu entrada.

¡Te espero!
`;
            await Sharing.shareAsync(uri, {
                mimeType: 'image/png',
                dialogTitle: 'Compartir Pase de Visita',
                message: message
            });
        } catch (e) {
            Alert.alert("Error", "No se pudo compartir la imagen.");
        }
    };

    // --- PICKERS DE FECHA ---
    const showPicker = (target, mode) => {
        setPickerConfig({ target, mode });
        setIsPickerVisible(true);
    };
    const handleConfirmPicker = (selectedDate) => {
        setIsPickerVisible(false);
        if (selectedDate) {
            if (pickerConfig.target === 'start') {
                setVisitStartDate(selectedDate);
                if (selectedDate > visitEndDate) setVisitEndDate(new Date(selectedDate.getTime() + 60 * 60 * 1000));
            } else if (pickerConfig.target === 'end') {
                setVisitEndDate(selectedDate);
            } else if (pickerConfig.target === 'recStart') {
                setRecurringStartTime(selectedDate);
            } else if (pickerConfig.target === 'recEnd') {
                setRecurringEndTime(selectedDate);
            }
        }
    };

    const selectedProperty = colonoProperties.find(
        p => p.id === selectedPropertyId
    );


    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
                        <Box flex={1} p="$6" justifyContent={qrId ? "center" : "flex-start"}>

                            {qrId ? (
                                // --- VISTA DE ÉXITO (QR) ---
                                <VStack space="lg" alignItems="center">
                                    <Icon as={Check} size="xl" color={COLOR_BASE} />
                                    <Heading size="2xl" textAlign="center">Visita Registrada</Heading>
                                    <Text size="md" color="$coolGray500" textAlign="center">
                                        Comparte este Pase de Visita con {generatedVisitInfo.visitorName}.
                                    </Text>

                                    <ViewShot ref={qrCodeRef} options={{ fileName: "Pase-Visita", format: "png", quality: 1.0 }}>
                                        <Box bg={COLOR_BASE} p="$6" rounded="$2xl" shadow="2" mt="$6" w={320}>
                                            <VStack space="md" alignItems="center">
                                                <Heading color={COLOR_ACCENT} size="lg">PASE DE VISITA</Heading>
                                                <Box bg="$white" p="$4" rounded="$lg">
                                                    <QRCode value={qrId} size={180} color={COLOR_BASE} />
                                                </Box>
                                                <VStack space="sm" w="$full" alignItems="center">
                                                    <Text size="lg" color="$white" fontWeight="$bold">{generatedVisitInfo.visitorName}</Text>
                                                    <Divider bg="$coolGray500" my="$2" />
                                                    <Text size="sm" color="$coolGray300">Visita a: <Text color="$white">{generatedVisitInfo.colonoName}</Text></Text>
                                                    <Text size="sm" color="$coolGray300">Propiedad: <Text color="$white">{generatedVisitInfo.propertyAddress}</Text></Text>
                                                    <Text size="sm" color="$coolGray300">Fecha: <Text color="$white">{isRecurring ? "RECURRENTE" : moment(generatedVisitInfo.visitDate).format('D MMM YYYY')}</Text></Text>
                                                    {generatedVisitInfo.entryMethod !== 'Peatón' && (
                                                        <Text size="sm" color="$coolGray300">Vehículo: <Text color="$white">{generatedVisitInfo.vehicle.plates} ({generatedVisitInfo.vehicle.color})</Text></Text>
                                                    )}
                                                </VStack>
                                            </VStack>
                                        </Box>
                                    </ViewShot>

                                    <HStack space="md" mt="$6" w="100%">
                                        <Button flex={1} variant="outline" action="secondary" onPress={onSaveImageAsync} rounded="$lg">
                                            <ButtonIcon as={Download} size="sm" mr="$2" />
                                            <ButtonText>Guardar</ButtonText>
                                        </Button>
                                        <Button flex={1} variant="outline" action="secondary" onPress={onShareAsync} rounded="$lg">
                                            <ButtonIcon as={Share2} size="sm" mr="$2" />
                                            <ButtonText>Compartir</ButtonText>
                                        </Button>
                                    </HStack>
                                    <Button size="lg" bg={COLOR_BASE} onPress={handleDone} mt="$4" w="$full" rounded="$lg">
                                        <ButtonIcon as={Check} size="md" mr="$2" color={COLOR_ACCENT} />
                                        <ButtonText color={COLOR_ACCENT}>Hecho</ButtonText>
                                    </Button>
                                </VStack>
                            ) : (
                                // --- FORMULARIO DE REGISTRO ---
                                <>
                                    <VStack space="sm" mb="$8">
                                        <Heading size="3xl">Nueva Visita</Heading>
                                        <Text size="md" color="$coolGray500">Ingresa los datos para generar el acceso.</Text>
                                    </VStack>

                                    <VStack space="xl">
                                        {/* 1. SELECCIÓN DE PROPIEDAD */}
                                        <FormControl isRequired>
                                            <FormControlLabel mb="$1">
                                                <FormControlLabelText>Propiedad</FormControlLabelText>
                                            </FormControlLabel>

                                            <Select
                                                onValueChange={setSelectedPropertyId}
                                                selectedValue={selectedPropertyId}
                                                isDisabled={loadingProperties}
                                            >
                                                <SelectTrigger
                                                    variant="outline"
                                                    size="md"
                                                    rounded="$lg"
                                                    bg="$coolGray50"
                                                    borderColor="$coolGray200"
                                                >
                                                    <Icon as={Building} size="md" color="$coolGray400" mr="$3" />

                                                    <SelectInput
                                                        placeholder="Selecciona tu propiedad"
                                                        value={
                                                            colonoProperties.find(p => p.id === selectedPropertyId)?.address || ''
                                                        }
                                                    />

                                                    <Icon as={ChevronDown} size="md" color="$coolGray400" mr="$3" />
                                                </SelectTrigger>

                                                <SelectPortal>
                                                    <SelectBackdrop />
                                                    <SelectContent>
                                                        <SelectDragIndicatorWrapper>
                                                            <SelectDragIndicator />
                                                        </SelectDragIndicatorWrapper>

                                                        <SelectItem label="Seleccionar" value={null} />

                                                        {colonoProperties.map(prop => (
                                                            <SelectItem
                                                                key={prop.id}
                                                                label={prop.address}
                                                                value={prop.id}
                                                            />
                                                        ))}
                                                    </SelectContent>
                                                </SelectPortal>
                                            </Select>
                                        </FormControl>


                                        {/* 2. DATOS DEL VISITANTE */}
                                        <VStack space="md">
                                            <Heading size="sm" color="$coolGray500">Datos del Visitante</Heading>
                                            <FormControl isRequired>
                                                <Input variant="outline" size="md" rounded="$lg" bg="$coolGray50" borderColor="$coolGray200">
                                                    <Icon as={User} size="md" color="$coolGray400" mr="$3" />
                                                    <InputField placeholder="Nombre completo" value={visitorName} onChangeText={setVisitorName} />
                                                </Input>
                                            </FormControl>
                                            <FormControl>
                                                <Input variant="outline" size="md" rounded="$lg" bg="$coolGray50" borderColor="$coolGray200">
                                                    <Icon as={Phone} size="md" color="$coolGray400" mr="$3" />
                                                    <InputField
                                                        placeholder="Teléfono Obligatorio"
                                                        value={visitorPhone}
                                                        onChangeText={handlePhoneChange}
                                                        keyboardType="number-pad"
                                                        maxLength={10} // Limita a 10 caracteres
                                                    />
                                                </Input>
                                            </FormControl>
                                        </VStack>

                                        {/* 3. TIPO Y FECHA */}
                                        <VStack space="md">
                                            <Heading size="sm" color="$coolGray500">Detalles de la Visita</Heading>

                                            <FormControl>
                                                <FormControlLabel mb="$2"><FormControlLabelText>Tipo</FormControlLabelText></FormControlLabel>
                                                <ButtonGroup isAttached>
                                                    {['Social', 'Servicio', 'Delivery'].map(type => (
                                                        <Button
                                                            key={type}
                                                            flex={1}
                                                            variant={visitType === type ? 'solid' : 'outline'}
                                                            action={visitType === type ? 'primary' : 'secondary'}
                                                            bg={visitType === type ? COLOR_BASE : 'transparent'}
                                                            borderColor={visitType === type ? COLOR_BASE : '$coolGray300'}
                                                            onPress={() => setVisitType(type)}
                                                        >
                                                            <ButtonText color={visitType === type ? COLOR_ACCENT : COLOR_BASE} fontSize="$2xs">{type}</ButtonText>
                                                        </Button>
                                                    ))}
                                                </ButtonGroup>
                                            </FormControl>

                                            {/* --- RECURRENCIA --- */}
                                            <Box bg="$coolGray50" p="$4" rounded="$lg" borderWidth="$1" borderColor="$coolGray200">
                                                <HStack justifyContent="space-between" alignItems="center" mb={isRecurring ? "$4" : "$0"}>
                                                    <HStack alignItems="center">
                                                        <Icon as={Repeat} color={COLOR_BASE} size="sm" mr="$2" />
                                                        <Text fontWeight="$bold" color={COLOR_BASE}>Visita Recurrente</Text>
                                                    </HStack>
                                                    <Switch
                                                        value={isRecurring}
                                                        onToggle={setIsRecurring}
                                                        trackColor={{ false: "#E0E0E0", true: COLOR_BASE }}
                                                        thumbColor={isRecurring ? COLOR_ACCENT : "#f4f3f4"}
                                                    />
                                                </HStack>

                                                {isRecurring && (
                                                    <VStack space="md">
                                                        {/* FOTO OBLIGATORIA */}
                                                        <FormControl isRequired>
                                                            <FormControlLabel><FormControlLabelText size="sm">Foto del Visitante</FormControlLabelText></FormControlLabel>
                                                            <Pressable onPress={handlePhotoPick} borderWidth="$1" borderColor="$coolGray300" rounded="$lg" h={120} justifyContent="center" alignItems="center" bg="$white">
                                                                {visitorPhoto ? (
                                                                    <Image source={{ uri: visitorPhoto }} alt="Foto Visitante" w="$full" h="$full" rounded="$lg" resizeMode="cover" />
                                                                ) : (
                                                                    <VStack alignItems="center">
                                                                        <Icon as={Camera} size="xl" color="$coolGray400" />
                                                                        <Text size="xs" color="$coolGray400" mt="$2">Tocar para agregar foto</Text>
                                                                    </VStack>
                                                                )}
                                                            </Pressable>
                                                        </FormControl>

                                                        {/* ACCESO LIBRE */}
                                                        <HStack justifyContent="space-between" alignItems="center">
                                                            <Text size="sm">Acceso Libre 24/7</Text>
                                                            <Switch
                                                                value={freeAccess}
                                                                onToggle={setFreeAccess}
                                                                size="sm"
                                                            />
                                                        </HStack>

                                                        {/* HORARIOS (Si no es acceso libre) */}
                                                        {!freeAccess && (
                                                            <VStack space="sm">
                                                                <Text size="sm" fontWeight="$bold">Días Permitidos:</Text>
                                                                <HStack justifyContent="space-between">
                                                                    {DAYS_OF_WEEK.map((day) => (
                                                                        <Pressable
                                                                            key={day.id}
                                                                            onPress={() => toggleDay(day.id)}
                                                                            bg={recurringDays.includes(day.id) ? COLOR_BASE : '$white'}
                                                                            borderColor={recurringDays.includes(day.id) ? COLOR_BASE : '$coolGray300'}
                                                                            borderWidth="$1"
                                                                            w={35} h={35} rounded="$full" justifyContent="center" alignItems="center"
                                                                        >
                                                                            <Text size="xs" color={recurringDays.includes(day.id) ? COLOR_ACCENT : '$coolGray500'} fontWeight="bold">{day.label}</Text>
                                                                        </Pressable>
                                                                    ))}
                                                                </HStack>

                                                                <Text size="sm" fontWeight="$bold" mt="$2">Horario:</Text>
                                                                <HStack space="md">
                                                                    <Pressable flex={1} onPress={() => showPicker('recStart', 'time')}>
                                                                        <Input isReadOnly size="sm" bg="$white"><InputField value={moment(recurringStartTime).format('HH:mm')} /></Input>
                                                                    </Pressable>
                                                                    <Text alignSelf="center">-</Text>
                                                                    <Pressable flex={1} onPress={() => showPicker('recEnd', 'time')}>
                                                                        <Input isReadOnly size="sm" bg="$white"><InputField value={moment(recurringEndTime).format('HH:mm')} /></Input>
                                                                    </Pressable>
                                                                </HStack>
                                                            </VStack>
                                                        )}
                                                    </VStack>
                                                )}
                                            </Box>

                                            {/* FECHAS (Solo si no es recurrente) */}
                                            {!isRecurring && (
                                                <>
                                                    <DateTimeInput label="Inicio de la visita" date={visitStartDate} onDatePress={() => showPicker('start', 'date')} onTimePress={() => showPicker('start', 'time')} />
                                                    <DateTimeInput label="Fin de la visita" date={visitEndDate} onDatePress={() => showPicker('end', 'date')} onTimePress={() => showPicker('end', 'time')} />
                                                </>
                                            )}

                                            {/* ACOMPAÑANTES (SOLO SI ES SOCIAL) */}
                                            {visitType === 'Social' && (
                                                <Box bg="$coolGray50" p="$4" rounded="$lg" borderWidth="$1" borderColor="$coolGray200">
                                                    <Heading size="sm" mb="$2">Acompañantes</Heading>
                                                    <FormControl mb="$2">
                                                        <FormControlLabel><FormControlLabelText size="sm">¿Cuántas personas más vienen?</FormControlLabelText></FormControlLabel>
                                                        <Input variant="outline" size="sm" bg="white">
                                                            <Icon as={Users} ml="$2" size="sm" color="$coolGray400" />
                                                            <InputField
                                                                placeholder="0"
                                                                keyboardType="number-pad"
                                                                value={numberOfCompanions}
                                                                onChangeText={handleCompanionCountChange}
                                                            />
                                                        </Input>
                                                    </FormControl>
                                                    {companionNames.length > 0 && (
                                                        <VStack space="sm">
                                                            {companionNames.map((name, index) => (
                                                                <Input key={index} variant="outline" size="sm" bg="white">
                                                                    <InputField
                                                                        placeholder={`Nombre Acompañante ${index + 1}`}
                                                                        value={name}
                                                                        onChangeText={(text) => handleCompanionNameChange(text, index)}
                                                                    />
                                                                </Input>
                                                            ))}
                                                        </VStack>
                                                    )}
                                                </Box>
                                            )}
                                        </VStack>

                                        {/* 4. TRANSPORTE Y VEHÍCULO */}
                                        <VStack space="md">
                                            <Heading size="sm" color="$coolGray500">Transporte</Heading>

                                            <FormControl>
                                                <FormControlLabel mb="$1"><FormControlLabelText>Método de Entrada</FormControlLabelText></FormControlLabel>
                                                <Select onValueChange={setEntryMethod} selectedValue={entryMethod}>
                                                    <SelectTrigger variant="outline" size="md" rounded="$lg" bg="$coolGray50" borderColor="$coolGray200">
                                                        <SelectInput placeholder="Selecciona método" />
                                                        <Icon as={ChevronDown} mr="$3" />
                                                    </SelectTrigger>
                                                    <SelectPortal>
                                                        <SelectBackdrop />
                                                        <SelectContent>
                                                            <SelectDragIndicatorWrapper><SelectDragIndicator /></SelectDragIndicatorWrapper>
                                                            {ENTRY_METHODS.map((method) => (
                                                                <SelectItem key={method.value} label={method.label} value={method.value} />
                                                            ))}
                                                        </SelectContent>
                                                    </SelectPortal>
                                                </Select>
                                            </FormControl>

                                            {/* CAMPOS DE VEHÍCULO (CONDICIONALES) */}
                                            {entryMethod !== 'Peatón' && (
                                                <VStack space="md" p="$4" bg="$coolGray50" rounded="$lg" borderWidth="$1" borderColor="$coolGray200">
                                                    <FormControl isRequired>
                                                        <FormControlLabel mb="$1"><FormControlLabelText>Placas</FormControlLabelText></FormControlLabel>
                                                        <Input variant="outline" size="md" bg="white">
                                                            <Icon as={Hash} size="md" color="$coolGray400" ml="$3" />
                                                            <InputField placeholder="ABC-123" value={vehiclePlates} onChangeText={setVehiclePlates} autoCapitalize="characters" />
                                                        </Input>
                                                    </FormControl>
                                                    <FormControl isRequired>
                                                        <FormControlLabel mb="$1"><FormControlLabelText>Color</FormControlLabelText></FormControlLabel>
                                                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                                            <HStack space="sm" pb="$1">
                                                                {VEHICLE_COLORS.map(color => (
                                                                    <Pressable
                                                                        key={color}
                                                                        onPress={() => setVehicleColor(color)}
                                                                        bg={vehicleColor === color ? COLOR_BASE : "$white"}
                                                                        borderColor={vehicleColor === color ? COLOR_BASE : "$coolGray300"}
                                                                        borderWidth="$1"
                                                                        rounded="$full"
                                                                        px="$3"
                                                                        py="$1"
                                                                    >
                                                                        <Text size="xs" color={vehicleColor === color ? COLOR_ACCENT : "$coolGray600"} fontWeight="bold">{color}</Text>
                                                                    </Pressable>
                                                                ))}
                                                            </HStack>
                                                        </ScrollView>
                                                    </FormControl>
                                                </VStack>
                                            )}
                                        </VStack>

                                        <Button size="lg" bg={COLOR_BASE} mt="$4" onPress={handleRegisterVisit} isDisabled={isGenerating}>
                                            {isGenerating && <ButtonSpinner color={COLOR_ACCENT} mr="$2" />}
                                            <ButtonText color={COLOR_ACCENT} fontWeight="bold">{isGenerating ? "Generando..." : "Generar QR de Invitación"}</ButtonText>
                                        </Button>
                                    </VStack>
                                </>
                            )}
                        </Box>
                    </ScrollView>
                </TouchableWithoutFeedback>
            </KeyboardAvoidingView>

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