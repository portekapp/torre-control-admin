import { useAuth } from '@/app/context/AuthContext';
import { db, storage } from '@/app/utils/firebaseClient';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router'; // Importar useLocalSearchParams
import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import React, { useEffect, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, ScrollView, TouchableWithoutFeedback } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
    Box, Button, ButtonIcon, ButtonSpinner, ButtonText, Divider, FormControl, FormControlLabel,
    FormControlLabelText, Heading, HStack, Icon, Input, InputField,
    Switch,
    Textarea, TextareaInput, VStack
} from '@gluestack-ui/themed';
import { Badge, Briefcase, Building, Camera, Car, Check, Hash, Phone, User, Users } from 'lucide-react-native';

const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";

const FormInput = ({ icon, label, ...props }) => (
    <FormControl isRequired={props.isRequired}>
        <FormControlLabel mb="$1"><FormControlLabelText>{label}</FormControlLabelText></FormControlLabel>
        <Input variant="outline" size="lg" rounded="$lg" bg="$coolGray50" borderWidth="$1" borderColor="$coolGray200" sx={{ ":focus": { borderColor: "$black" } }}>
            <Icon as={icon} size="md" color="$coolGray400" ml="$3" /><InputField {...props} />
        </Input>
    </FormControl>
);

export default function AccesoLibreScreen() {
    const { user } = useAuth();
    const router = useRouter();
    const params = useLocalSearchParams(); // Obtener parámetros de la ruta

    // Estados del formulario
    const [name, setName] = useState('');
    const [company, setCompany] = useState('');
    const [identification, setIdentification] = useState('');
    const [phone, setPhone] = useState('');
    const [reason, setReason] = useState('');
    const [vehiclePlates, setVehiclePlates] = useState('');
    const [vehicleInfo, setVehicleInfo] = useState('');
    const [numberOfCompanions, setNumberOfCompanions] = useState('');
    const [companionNames, setCompanionNames] = useState([]);
    const [registersEquipment, setRegistersEquipment] = useState(false);
    const [equipmentDetails, setEquipmentDetails] = useState('');
    const [idPhoto, setIdPhoto] = useState(null);
    const [vehiclePhoto, setVehiclePhoto] = useState(null);
    const [equipmentPhoto, setEquipmentPhoto] = useState(null);
    const [loading, setLoading] = useState(false);

    // --- NUEVO: PRE-LLENAR FORMULARIO SI VIENE DE "SOLICITUDES DE REPARTO" ---
    useEffect(() => {
        if (params.name) setName(params.name);
        if (params.company) setCompany(params.company);
    }, [params]);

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

    const handleTakePhoto = async (type) => {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permiso denegado', 'Se necesita acceso a la cámara.');
            return;
        }
        let result = await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.5,
        });
        if (!result.canceled) {
            if (type === 'id') setIdPhoto(result.assets[0]);
            if (type === 'vehicle') setVehiclePhoto(result.assets[0]);
            if (type === 'equipment') setEquipmentPhoto(result.assets[0]);
        }
    };

    const uploadImageAsync = async (uri, folder) => {
        const response = await fetch(uri);
        const blob = await response.blob();
        const storageRef = ref(storage, `free_access_photos/${folder}/${Date.now()}_${user.uid}`);
        await uploadBytes(storageRef, blob);
        return await getDownloadURL(storageRef);
    };

    const handleSubmit = async () => {
        if (!name || !company || !identification || !reason) {
            Alert.alert("Datos Incompletos", "Por favor, completa nombre, empresa, identificación y motivo.");
            return;
        }
        // ... (resto de validaciones)
        setLoading(true);
        try {
            const [idPhotoUrl, vehiclePhotoUrl, equipmentPhotoUrl] = await Promise.all([
                idPhoto ? uploadImageAsync(idPhoto.uri, 'identifications') : Promise.resolve(null),
                vehiclePhoto ? uploadImageAsync(vehiclePhoto.uri, 'vehicles') : Promise.resolve(null),
                equipmentPhoto ? uploadImageAsync(equipmentPhoto.uri, 'equipment') : Promise.resolve(null)
            ]);

            const guardDoc = await getDoc(doc(db, 'users', user.uid));

            // Guardar el registro de acceso
            const accessDocRef = await addDoc(collection(db, 'freeAccess'), {
                name: name,
                company: company,
                identification: identification,
                phone: phone,
                reason: reason,
                vehiclePlates: vehiclePlates.toUpperCase(),
                vehicleInfo: vehicleInfo,
                identificationPhotoUrl: idPhotoUrl,
                vehiclePhotoUrl: vehiclePhotoUrl,
                status: 'activo',
                entryTime: serverTimestamp(),
                exitTime: null,
                guardId: user.uid,
                guardName: guardDoc.data()?.name || 'Guardia',
                createdAt: serverTimestamp(),
                numberOfCompanions: parseInt(numberOfCompanions) || 0,
                companionNames: companionNames.filter(name => name.trim() !== ''),
                registersEquipment: registersEquipment,
                equipmentDetails: equipmentDetails,
                equipmentPhotoUrl: equipmentPhotoUrl,
            });

            // --- NUEVO: ACTUALIZAR LA SOLICITUD DE REPARTO ---
            if (params.multiDeliveryRequestId) {
                const requestRef = doc(db, 'multiDeliveryRequests', params.multiDeliveryRequestId);
                await updateDoc(requestRef, {
                    status: 'in_progress',
                    guardEntryId: accessDocRef.id // Enlazar el registro de acceso
                });
            }

            Alert.alert("Acceso Registrado", `Se ha registrado la entrada de ${name} (${company}).`, [
                { text: "OK", onPress: () => router.push("/(app)/guardia") }
            ]);

        } catch (error) {
            console.error("Error al registrar acceso:", error);
            Alert.alert("Error", "No se pudo registrar la entrada.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
                        <Box p="$6">
                            <VStack space="lg">
                                <Heading size="lg" color={COLOR_BASE}>Datos del Responsable</Heading>
                                <FormInput isRequired icon={User} label="Nombre Completo" placeholder="Nombre del conductor" value={name} onChangeText={setName} />
                                <FormInput isRequired icon={Building} label="Empresa" placeholder="Ej: CFE, Telmex, Contratista" value={company} onChangeText={setCompany} />
                                <FormInput isRequired icon={Badge} label="Identificación" placeholder="INE o Gafete Empresarial" value={identification} onChangeText={setIdentification} />
                                <FormInput icon={Phone} label="Teléfono" placeholder="" value={phone} onChangeText={(text) => setPhone(text.replace(/[^0-9]/g, ''))} keyboardType="number-pad" />

                                <Divider my="$4" />
                                <Heading size="lg" color={COLOR_BASE}>Detalles de la Visita</Heading>

                                <FormControl isRequired>
                                    <FormControlLabel mb="$1"><FormControlLabelText>Motivo y detalles de visita *</FormControlLabelText></FormControlLabel>
                                    <Textarea bg="$coolGray50" rounded="$lg" h={100} borderWidth="$1" borderColor="$coolGray200">
                                        <TextareaInput placeholder="Ej: Mantenimiento a bomba de agua..." value={reason} onChangeText={setReason} multiline />
                                    </Textarea>
                                </FormControl>
                                <FormControl>
                                    <FormControlLabel mb="$1"><FormControlLabelText>Número de Acompañantes</FormControlLabelText></FormControlLabel>
                                    <Input variant="outline" size="lg" rounded="$lg" bg="$coolGray50" borderWidth="$1" borderColor="$coolGray200">
                                        <Icon as={Users} size="md" color="$coolGray400" ml="$3" />
                                        <InputField placeholder="0" value={numberOfCompanions} onChangeText={handleCompanionCountChange} keyboardType="number-pad" />
                                    </Input>
                                </FormControl>
                                {companionNames.length > 0 && (
                                    <VStack space="md" p="$4" bg="$coolGray50" rounded="$lg">
                                        <Heading size="sm">Nombres de Acompañantes</Heading>
                                        {companionNames.map((name, index) => (
                                            <Input key={index} variant="underlined" size="md">
                                                <Icon as={User} size="sm" color="$coolGray400" mr="$2" />
                                                <InputField placeholder={`Nombre Acompañante ${index + 1} *`} value={name} onChangeText={(text) => handleCompanionNameChange(text, index)} />
                                            </Input>
                                        ))}
                                    </VStack>
                                )}
                                <Divider my="$4" />
                                <Heading size="lg" color={COLOR_BASE}>Vehículo</Heading>
                                <FormInput icon={Hash} label="Placas " placeholder="ABC-123" value={vehiclePlates} onChangeText={setVehiclePlates} autoCapitalize="characters" />
                                <FormInput icon={Car} label="Tipo y Color " placeholder="Ej: Nissan Tsuru Blanco" value={vehicleInfo} onChangeText={setVehicleInfo} />
                                <Divider my="$4" />
                                <Heading size="lg" color={COLOR_BASE}>Equipo y Fotos</Heading>
                                <FormControl>
                                    <HStack space="md" alignItems="center" justifyContent="space-between">
                                        <FormControlLabel><FormControlLabelText>¿Registra equipo de trabajo?</FormControlLabelText></FormControlLabel></HStack>
                                    <Switch value={registersEquipment} onToggle={setRegistersEquipment} trackColor={{ false: "$coolGray300", true: COLOR_BASE }} thumbColor={registersEquipment ? COLOR_ACCENT : "$coolGray100"} />
                                </FormControl>
                            </VStack>
                            {registersEquipment && (
                                <VStack space="md" mt="$2">
                                    <FormControl isRequired>
                                        <FormControlLabel mb="$1"><FormControlLabelText>Detalle del equipo *</FormControlLabelText></FormControlLabel>
                                        <Textarea bg="$coolGray50" rounded="$lg" h={100} borderWidth="$1" borderColor="$coolGray200">
                                            <TextareaInput placeholder="Ej: Escalera, 2 cajas de herramientas..." value={equipmentDetails} onChangeText={setEquipmentDetails} multiline />
                                        </Textarea>
                                    </FormControl>
                                    <Button variant="outline" action="secondary" onPress={() => handleTakePhoto('equipment')}>
                                        <ButtonIcon as={Briefcase} mr="$2" />
                                        <ButtonText>{equipmentPhoto ? "Foto de Equipo Capturada" : "Tomar Foto del Equipo *"}</ButtonText>
                                        {equipmentPhoto && <Icon as={Check} color="$green500" ml="$2" />}
                                    </Button>
                                </VStack>
                            )}
                            <Button variant="outline" action="secondary" onPress={() => handleTakePhoto('id')} mt="$4">
                                <ButtonIcon as={Camera} mr="$2" />
                                <ButtonText>{idPhoto ? "ID Capturada (Volver a tomar)" : "Tomar Foto de Identificación"}</ButtonText>
                                {idPhoto && <Icon as={Check} color="$green500" ml="$2" />}
                            </Button>
                            <Button variant="outline" action="secondary" onPress={() => handleTakePhoto('vehicle')}>
                                <ButtonIcon as={Car} mr="$2" />
                                <ButtonText>{vehiclePhoto ? "Foto de Vehículo Capturada" : "Tomar Foto del Vehículo"}</ButtonText>
                                {vehiclePhoto && <Icon as={Check} color="$green500" ml="$2" />}
                            </Button>
                            <Button size="lg" bg={COLOR_BASE} mt="$8" onPress={handleSubmit} isDisabled={loading}>
                                {loading && <ButtonSpinner color={COLOR_ACCENT} />}
                                <ButtonText color={COLOR_ACCENT} fontWeight="$bold">{loading ? "Registrando..." : "Registrar Entrada"}</ButtonText>
                            </Button>
                        </Box>
                    </ScrollView>
                </TouchableWithoutFeedback>
            </KeyboardAvoidingView>
        </SafeAreaView >
    );
}