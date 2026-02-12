import { db } from '../utils/firebaseClient';
// --- 1. CAMBIO EN LA IMPORTACIÓN ---
import { router, useGlobalSearchParams } from 'expo-router'; // Usar useGlobalSearchParams
import { collection, getDocs, query, where } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Box,
    Button,
    ButtonSpinner,
    ButtonText,
    FormControl,
    Heading,
    Icon,
    Input, InputField,
    Pressable,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { ArrowLeft, KeySquare } from 'lucide-react-native';

export default function PreRegistroScreen() {
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);

    // --- 2. CAMBIO DE HOOK ---
    const params = useGlobalSearchParams();


    console.log(params);
    // --- 3. CAMBIO EN EL useEffect Y SU DEPENDENCIA ---
    useEffect(() => {
        console.log("Parámetros globales recibidos:", params);
        if (params.code) {
            console.log("Código encontrado:", params.code);
            setCode(String(params.code)); // Convertir a string por si acaso
        } else {
            console.log("No se encontró el parámetro 'code'.");
        }
    }, [params]); // Depender del objeto 'params' completo

    const handleVerifyCode = async () => {
        if (code.length !== 6) {
            Alert.alert("Código inválido", "El código de acceso debe tener 6 dígitos.");
            return;
        }
        setLoading(true);
        try {
            const q = query(
                collection(db, 'propertyAccessCodes'),
                where('code', '==', code),
                where('status', '==', 'active')
            );
            const querySnapshot = await getDocs(q);

            if (querySnapshot.empty) {
                Alert.alert("Código no válido", "El código ingresado no existe, ya fue utilizado o ha expirado.");
                return;
            }

            const codeData = querySnapshot.docs[0].data();
            const codeId = querySnapshot.docs[0].id;

            router.push({
                pathname: '/completar-registro',
                params: {
                    codeId: codeId,
                    colonoName: codeData.colonoName,
                    propertyAddress: codeData.propertyAddress,
                    colonoId: codeData.colonoId,
                }
            });

        } catch (error) {
            Alert.alert("Error", "Ocurrió un problema al verificar el código.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <Box position="absolute" top="$12" left="$6" zIndex={1}>
                    <Pressable onPress={() => router.back()} p="$2">
                        <Icon as={ArrowLeft} size="xl" color="$coolGray800" />
                    </Pressable>
                </Box>

                <ScrollView
                    contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
                    keyboardShouldPersistTaps="handled"
                >
                    <Box p="$8">
                        <VStack space="md" mb="$10" alignItems="center">
                            <Icon as={KeySquare} size="xl" color="$coolGray800" mb="$4" />
                            <Heading size="2xl" textAlign="center">Pre-Registro de Visita</Heading>
                            <Text size="lg" color="$coolGray500" textAlign="center">
                                Ingresa el código de 6 dígitos que te compartieron.
                            </Text>
                        </VStack>

                        <VStack space="lg">
                            <FormControl>
                                <Input variant="underlined" size="xl" borderColor="$coolGray200" sx={{ ":focus": { borderColor: "$black" } }}>
                                    <InputField
                                        placeholder="000000"
                                        placeholderTextColor="$coolGray300"
                                        value={code}
                                        onChangeText={setCode}
                                        keyboardType="number-pad"
                                        maxLength={6}
                                        color="$black"
                                        fontSize="$2xl"
                                        fontWeight="$bold"
                                        textAlign="center"
                                        letterSpacing="$2xl"
                                    />
                                </Input>
                            </FormControl>

                            <Button
                                size="lg"
                                mt="$6"
                                bg="$black"
                                sx={{ ":hover": { bg: "$coolGray800" } }}
                                onPress={handleVerifyCode}
                                isDisabled={loading}
                                rounded="$lg"
                            >
                                {loading && <ButtonSpinner color="$white" />}
                                <ButtonText color="$white" fontWeight="$bold">
                                    {loading ? "Verificando..." : "Continuar"}
                                </ButtonText>
                            </Button>
                        </VStack>
                    </Box>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}