import { useAuth } from '@/app/context/AuthContext';
import { db } from '@/app/utils/firebaseClient';
import { useFocusEffect, useRouter } from 'expo-router';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import React, { useCallback, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, ScrollView, TouchableWithoutFeedback } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Box,
    Button,
    ButtonSpinner,
    ButtonText,
    FormControl, FormControlLabel,
    FormControlLabelText,
    Heading,
    Icon,
    Input, InputField,
    Spinner,
    VStack
} from '@gluestack-ui/themed';
// 1. Importar el nuevo icono
import { Phone, PhoneForwarded, User } from 'lucide-react-native';

// --- CONSTANTES DE COLOR ---
const COLOR_BASE = "#05261A"; // Verde Oscuro
const COLOR_ACCENT = "#E0F252"; // Verde Fosforescente
const COLOR_TEXT_MUTED = "#6E6E73";

export default function EditarPerfilScreen() {
    const { user } = useAuth();
    const router = useRouter();

    // 2. AÑADIR NUEVO ESTADO PARA EL TELÉFONO DE EMERGENCIA
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [emergencyPhone, setEmergencyPhone] = useState(''); // Nuevo estado

    // Estados de la UI
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    // Cargar los datos del perfil actual al enfocar la pantalla
    useFocusEffect(useCallback(() => {
        const fetchUserProfile = async () => {
            if (user) {
                setLoading(true);
                try {
                    const userDoc = await getDoc(doc(db, 'users', user.uid));
                    if (userDoc.exists()) {
                        const data = userDoc.data();
                        setName(data.name || '');
                        setPhone(data.phone || '');
                        setEmergencyPhone(data.emergencyPhone || ''); // 3. Cargar el nuevo campo
                    }
                } catch (error) {
                    console.error("Error al obtener el perfil:", error);
                    Alert.alert("Error", "No se pudo cargar tu información.");
                } finally {
                    setLoading(false);
                }
            }
        };
        fetchUserProfile();
    }, [user]));


    const handleNumericInput = (text, setter) => {
        // Esta expresión regular reemplaza cualquier carácter que NO sea un dígito (0-9)
        // con una cadena vacía.
        const numericValue = text.replace(/[^0-9]/g, '');
        setter(numericValue);
    };
    const handleSave = async () => {
        if (!name.trim()) {
            Alert.alert("Nombre requerido", "Por favor, ingresa tu nombre completo.");
            return;
        }

        setIsSaving(true);
        try {
            const userRef = doc(db, 'users', user.uid);
            // 4. GUARDAR EL NUEVO CAMPO EN FIRESTORE
            await updateDoc(userRef, {
                name: name,
                phone: phone,
                emergencyPhone: emergencyPhone // Guardar el nuevo campo
            });
            Alert.alert("Éxito", "Tu perfil ha sido actualizado.", [
                { text: "OK", onPress: () => router.back() }
            ]);
        } catch (error) {
            console.error("Error al actualizar el perfil:", error);
            Alert.alert("Error", "No se pudo guardar tu información.");
        } finally {
            setIsSaving(false);
        }
    };

    if (loading) {
        return (
            <Box flex={1} justifyContent="center" alignItems="center" bg="#f0f2f5">
                <Spinner size="large" />
            </Box>
        );
    }

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
                        <Box p="$6">
                            <Heading size="lg" color={COLOR_BASE} mb="$6">Editar Información Personal</Heading>

                            <VStack space="lg" bg="$white" p="$6" rounded="$2xl" shadow="1">
                                <FormControl>
                                    <FormControlLabel mb="$1">
                                        <FormControlLabelText>Nombre Completo</FormControlLabelText>
                                    </FormControlLabel>
                                    <Input variant="underlined" size="md">
                                        <Icon as={User} size="md" color="$coolGray400" mr="$3" />
                                        <InputField
                                            placeholder="Tu nombre"
                                            value={name}
                                            onChangeText={setName}
                                        />
                                    </Input>
                                </FormControl>

                                <FormControl>
                                    <FormControlLabel mb="$1">
                                        <FormControlLabelText>Teléfono de Contacto</FormControlLabelText>
                                    </FormControlLabel>
                                    <Input variant="underlined" size="md">
                                        <Icon as={Phone} size="md" color="$coolGray400" mr="$3" />
                                        <InputField
                                            placeholder="Tu número de teléfono"
                                            value={phone}
                                            onChangeText={(text) => handleNumericInput(text, setPhone)}
                                            keyboardType="number-pad"
                                        />
                                    </Input>
                                </FormControl>

                                {/* --- 5. NUEVO INPUT PARA TELÉFONO DE EMERGENCIA --- */}
                                <FormControl>
                                    <FormControlLabel mb="$1">
                                        <FormControlLabelText>Teléfono alternativo o emergencias</FormControlLabelText>
                                    </FormControlLabel>
                                    <Input variant="underlined" size="md">
                                        <Icon as={PhoneForwarded} size="md" color="$coolGray400" mr="$3" />
                                        <InputField
                                            placeholder="Contacto alternativo "
                                            value={emergencyPhone}
                                            onChangeText={(text) => handleNumericInput(text, setEmergencyPhone)}
                                            keyboardType="number-pad"
                                        />
                                    </Input>
                                </FormControl>

                                <Button
                                    size="lg"
                                    bg={COLOR_BASE}
                                    mt="$6"
                                    onPress={handleSave}
                                    isDisabled={isSaving}
                                    rounded="$lg"
                                >
                                    {isSaving && <ButtonSpinner color={COLOR_ACCENT} />}
                                    <ButtonText color={COLOR_ACCENT} fontWeight="$bold">
                                        {isSaving ? "Guardando..." : "Guardar Cambios"}
                                    </ButtonText>
                                </Button>
                            </VStack>
                        </Box>
                    </ScrollView>
                </TouchableWithoutFeedback>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}