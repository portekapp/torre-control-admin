import { db } from '@/app/utils/firebaseClient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- 1. IMPORTAR LA NUEVA LIBRERÍA DE FECHAS ---
import DateTimePickerModal from "react-native-modal-datetime-picker";

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Box,
    Button,
    ButtonSpinner,
    ButtonText,
    FormControl,
    Heading,
    HStack,
    Icon,
    Input, InputField,
    Pressable,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { ArrowLeft, CalendarDays, Car, Clock, Hash, Phone, User } from 'lucide-react-native';

const VEHICLE_COLORS = ['Blanco', 'Negro', 'Gris', 'Rojo', 'Azul', 'Verde', 'Plateado', 'Otro'];
moment.locale("es-mx");


// --- Componente de Input de Fecha/Hora CORREGIDO ---
const DateTimeInput = ({ label, date, onDatePress, onTimePress }) => (
    <FormControl mb="$4">
        <FormControl.Label mb="$2"><FormControl.Label.Text>{label}</FormControl.Label.Text></FormControl.Label>
        <HStack space="md">
            {/* Botón de Fecha */}
            <Pressable flex={1} onPress={onDatePress}>
                <HStack
                    bg="$coolGray100"
                    borderWidth="$1"
                    borderColor="$coolGray300"
                    rounded="$lg"
                    p="$3"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ ":active": { borderColor: "$black" } }}
                >
                    <Text color="$coolGray800" fontWeight="$medium">
                        {moment(date).format('ddd, D MMM')}
                    </Text>
                    <Icon as={CalendarDays} size="md" color="$coolGray500" />
                </HStack>
            </Pressable>
            {/* Botón de Hora */}
            <Pressable flex={1} onPress={onTimePress}>
                <HStack
                    bg="$coolGray100"
                    borderWidth="$1"
                    borderColor="$coolGray300"
                    rounded="$lg"
                    p="$3"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ ":active": { borderColor: "$black" } }}
                >
                    <Text color="$coolGray800" fontWeight="$medium">
                        {moment(date).format('LT')}
                    </Text>
                    <Icon as={Clock} size="md" color="$coolGray500" />
                </HStack>
            </Pressable>
        </HStack>
    </FormControl>
);

export default function CompletarRegistroVisita() {
    const params = useLocalSearchParams();
    const router = useRouter();
    const [accessCodeData, setAccessCodeData] = useState(null);
    const [loading, setLoading] = useState(true);

    const [visitorName, setVisitorName] = useState('');
    const [visitorPhone, setVisitorPhone] = useState('');
    const [visitStartDate, setVisitStartDate] = useState(new Date());
    const [visitEndDate, setVisitEndDate] = useState(new Date(Date.now() + 2 * 60 * 60 * 1000));
    const [vehiclePlates, setVehiclePlates] = useState('');
    const [vehicleType, setVehicleType] = useState('');
    const [vehicleColor, setVehicleColor] = useState('');
    const [userProfile, setUserProfile] = useState(null);

    // --- 2. LÓGICA SIMPLIFICADA PARA EL NUEVO PICKER ---
    const [isPickerVisible, setIsPickerVisible] = useState(false);
    const [pickerConfig, setPickerConfig] = useState({ mode: 'date', target: 'start' });

    useEffect(() => {
        if (!params.codeId) {
            Alert.alert("Error", "No se proporcionó un código de acceso.", [{ text: 'OK', onPress: () => router.back() }]);
            return;
        }

        const fetchAccessCodeData = async () => {
            setLoading(true);
            try {
                // 1. LEER EL CÓDIGO DE ACCESO
                const codeRef = doc(db, 'propertyAccessCodes', params.codeId);
                const codeSnap = await getDoc(codeRef);

                // Validar que el código exista y esté activo ANTES de continuar
                if (!codeSnap.exists() || codeSnap.data().status !== 'active') {
                    Alert.alert("Código Inválido", "Este código no existe, ya fue utilizado o ha expirado.", [{ text: 'OK', onPress: () => router.back() }]);
                    setLoading(false);
                    return;
                }

                const codeData = codeSnap.data();

                // 2. LEER LOS DATOS DEL COLONO y guardarlos en una variable local
                const userRef = doc(db, 'users', codeData.colonoId);
                const userSnap = await getDoc(userRef);

                if (!userSnap.exists()) {
                    throw new Error("El perfil del colono asociado a este código no fue encontrado.");
                }

                const colonoData = userSnap.data();

                // 3. ACTUALIZAR EL ESTADO AL FINAL, usando las variables locales
                // Ahora `colonoData.name` siempre tendrá el valor correcto.
                setAccessCodeData({ id: codeSnap.id, ...codeData, nombreColono: colonoData.name });
                // setUserProfile(colonoData); // Opcional, si usas este estado en otro lugar

            } catch (error) {
                console.error("Error al obtener datos de acceso:", error);
                Alert.alert("Error", "Ocurrió un problema al verificar el código.");
                router.back(); // Regresar si algo falla
            } finally {
                setLoading(false);
            }
        };

        fetchAccessCodeData();
    }, [params.codeId]);

    const handleSubmit = async () => {
        if (!visitorName.trim()) {
            Alert.alert("Dato Requerido", "Por favor, ingresa tu nombre.");
            return;
        }
        setLoading(true);
        try {
            const codeRef = doc(db, 'propertyAccessCodes', accessCodeData.id);
            await updateDoc(codeRef, { status: 'used' });
            await addDoc(collection(db, 'visits'), {
                colonoId: accessCodeData.colonoId,
                propertyAddress: accessCodeData.propertyAddress,
                status: 'pending_approval',
                createdAt: serverTimestamp(),
                visitorName: visitorName.trim(),
                visitorPhone: visitorPhone.trim(),
                visitDate: visitStartDate,
                visitStartDate: visitStartDate,
                visitEndDate: visitEndDate,
                vehicle: { plates: vehiclePlates.toUpperCase(), type: vehicleType, color: vehicleColor }
            });
            console.log(`PUSH NOTIFICATION: Enviar a colono ${accessCodeData.colonoId} sobre nueva solicitud de ${visitorName}.`);
            Alert.alert("Solicitud Enviada", "Tu solicitud ha sido enviada al colono para su aprobación.", [{ text: "OK", onPress: () => router.replace('/login') }]);
        } catch (error) {
            console.error("Error al enviar solicitud:", error);
            Alert.alert("Error", "No se pudo enviar tu solicitud.");
        } finally {
            setLoading(false);
        }
    };

    // --- 3. FUNCIONES ADAPTADAS PARA EL NUEVO PICKER ---
    const showPicker = (target, mode) => {
        setPickerConfig({ target, mode });
        setIsPickerVisible(true);
    };

    const hidePicker = () => {
        setIsPickerVisible(false);
    };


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

    if (loading || !accessCodeData) {
        return <Box flex={1} justifyContent="center" alignItems="center"><Text>Verificando código...</Text></Box>;
    }

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <Box position="absolute" top="$12" left="$6" zIndex={1}>
                    <Pressable onPress={() => router.back()} p="$2"><Icon as={ArrowLeft} size="xl" color="$coolGray800" /></Pressable>
                </Box>
                <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: 80, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
                    <Box px="$6">
                        <VStack space="md" mb="$8">
                            <Heading size="2xl">Solicitud de Visita</Heading>
                            <Text size="lg" color="$coolGray500">
                                Visita a <Text fontWeight="$bold">{accessCodeData.nombreColono}</Text> en <Text fontWeight="$bold">{accessCodeData.propertyAddress}</Text>
                            </Text>
                        </VStack>

                        <VStack space="xl">
                            {/* --- SECCIÓN 1: TUS DATOS --- */}
                            <VStack space="md">
                                <Heading size="lg">1. Tus Datos</Heading>
                                <FormControl>
                                    <Input variant="underlined" size="md">
                                        <Icon as={User} size="md" color="$coolGray400" mr="$3" />
                                        <InputField placeholder="Nombre Completo *" value={visitorName} onChangeText={setVisitorName} />
                                    </Input>
                                </FormControl>
                                <FormControl>
                                    <Input variant="underlined" size="md">
                                        <Icon as={Phone} size="md" color="$coolGray400" mr="$3" />
                                        <InputField placeholder="Teléfono " value={visitorPhone} onChangeText={setVisitorPhone} keyboardType="phone-pad" />
                                    </Input>
                                </FormControl>
                            </VStack>

                            {/* --- SECCIÓN 2: HORARIO (REDISEÑADA) --- */}
                            <VStack space="md">
                                <Heading size="lg">2. Horario de la Visita</Heading>
                                <DateTimeInput
                                    label="Inicio"
                                    date={visitStartDate}
                                    onDatePress={() => showPicker('start', 'date')}
                                    onTimePress={() => showPicker('start', 'time')}
                                />
                                <DateTimeInput
                                    label="Fin"
                                    date={visitEndDate}
                                    onDatePress={() => showPicker('end', 'date')}
                                    onTimePress={() => showPicker('end', 'time')}
                                />
                            </VStack>

                            {/* --- SECCIÓN 3: VEHÍCULO --- */}
                            <VStack space="md">
                                <Heading size="lg">3. Vehículo </Heading>
                                <FormControl>
                                    <Input variant="underlined" size="md">
                                        <Icon as={Hash} size="md" color="$coolGray400" mr="$3" />
                                        <InputField placeholder="Placas" value={vehiclePlates} onChangeText={setVehiclePlates} autoCapitalize="characters" />
                                    </Input>
                                </FormControl>
                                <FormControl>
                                    <Input variant="underlined" size="md">
                                        <Icon as={Car} size="md" color="$coolGray400" mr="$3" />
                                        <InputField placeholder="Tipo (Ej: Sedán, SUV)" value={vehicleType} onChangeText={setVehicleType} />
                                    </Input>
                                </FormControl>
                                <FormControl>
                                    <FormControl.Label mb="$2"><FormControl.Label.Text>Color</FormControl.Label.Text></FormControl.Label>
                                    <HStack flexWrap="wrap" space="sm">
                                        {VEHICLE_COLORS.map(color => (
                                            <Button
                                                key={color}
                                                variant={vehicleColor === color ? 'solid' : 'outline'}
                                                action={vehicleColor === color ? 'primary' : 'secondary'}
                                                bg={vehicleColor === color ? '$black' : 'transparent'}
                                                borderColor={vehicleColor === color ? '$black' : '$coolGray300'}
                                                onPress={() => setVehicleColor(color)}
                                                size="xs"
                                                mb="$2"
                                            >
                                                <ButtonText>{color}</ButtonText>
                                            </Button>
                                        ))}
                                    </HStack>
                                </FormControl>
                            </VStack>

                            <Button size="lg" bg="$black" mt="$8" onPress={handleSubmit} isDisabled={loading}>
                                {loading && <ButtonSpinner mr="$2" />}
                                <ButtonText>{loading ? "Enviando Solicitud..." : "Enviar Solicitud"}</ButtonText>
                            </Button>
                        </VStack>
                    </Box>
                </ScrollView>
            </KeyboardAvoidingView>

            {/* --- 4. RENDERIZADO DEL NUEVO MODAL PICKER --- */}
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