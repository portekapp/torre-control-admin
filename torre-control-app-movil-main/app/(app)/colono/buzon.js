import { useAuth } from '@/app/context/AuthContext';
import { auth, db, storage } from '@/app/utils/firebaseClient';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { addDoc, collection, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import React, { useCallback, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, ScrollView, TouchableWithoutFeedback } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Avatar, AvatarFallbackText, AvatarImage,
    Box,
    Button,
    ButtonIcon,
    ButtonSpinner,
    ButtonText,
    FormControl,
    Heading,
    HStack,
    Icon,
    Image, Pressable,
    Spinner,
    Text,
    Textarea, TextareaInput,
    VStack
} from '@gluestack-ui/themed';
import { Camera, Inbox, Send, X } from 'lucide-react-native';

// --- CONSTANTES DE COLOR ---
const COLOR_BASE = "#05261A"; // Verde Oscuro
const COLOR_ACCENT = "#E0F252"; // Verde Fosforescente
const COLOR_TEXT_MUTED = "#6E6E73";

export default function BuzonScreen() {
    const [message, setMessage] = useState('');
    const [images, setImages] = useState([]);
    const [loading, setLoading] = useState(false);
    const [userProfile, setUserProfile] = useState(null);
    const [loadingProfile, setLoadingProfile] = useState(true);
    const router = useRouter();
    const { user, userData } = useAuth();

    useFocusEffect(useCallback(() => {
        const fetchUserProfile = async () => {
            if (user) {
                setLoadingProfile(true);
                try {
                    const userDoc = await getDoc(doc(db, 'users', user.uid));
                    if (userDoc.exists()) {
                        setUserProfile(userDoc.data());
                    }
                } catch (error) {
                    console.error("Error al obtener el perfil:", error);
                } finally {
                    setLoadingProfile(false);
                }
            }
        };
        fetchUserProfile();
    }, [user]));

    // --- NUEVA FUNCIÓN PARA LIMPIAR EL FORMULARIO ---
    const resetForm = () => {
        setMessage('');
        setImages([]);
    };

    const handleImagePick = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permiso denegado', 'Necesitamos acceso a tu galería para añadir fotos.');
            return;
        }
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsMultipleSelection: true,
            quality: 0.7,
        });
        if (!result.canceled) {
            setImages(prev => [...prev, ...result.assets]);
        }
    };

    const handleRemoveImage = (index) => {
        setImages(prev => prev.filter((_, i) => i !== index));
    };

    const uploadImageAsync = async (uri) => {
        const response = await fetch(uri);
        const blob = await response.blob();
        const storageRef = ref(storage, `suggestions_photos/${Date.now()}_${auth.currentUser.uid}`);
        await uploadBytes(storageRef, blob);
        return await getDownloadURL(storageRef);
    };

    // --- FUNCIÓN handleSubmit ACTUALIZADA ---
    const handleSubmit = async () => {
        if (message.trim().length < 10) {
            Alert.alert("Mensaje muy corto", "Por favor, detalla un poco más tu propuesta.");
            return;
        }
        setLoading(true);
        try {
            const imageUrls = [];
            for (const image of images) {
                const url = await uploadImageAsync(image.uri);
                imageUrls.push(url);
            }

            await addDoc(collection(db, 'suggestions'), {
                userId: auth.currentUser.uid,
                userName: userProfile?.name || auth.currentUser.email,
                propertyAddress: userProfile?.houseNumbers?.[0] || 'N/A',
                message: message,
                fraccionamientoId: userData?.fraccionamientoId,
                imageUrls: imageUrls,
                createdAt: serverTimestamp(),
                status: 'received'
            });

            // Detener la carga ANTES de mostrar la alerta
            setLoading(false);

            Alert.alert("Propuesta Enviada", "Gracias, hemos recibido tu mensaje.", [
                {
                    text: "OK",
                    onPress: () => {
                        resetForm(); // Limpiar el formulario
                        router.back(); // Navegar de vuelta
                    }
                }
            ]);
        } catch (error) {
            console.error("Error al enviar propuesta: ", error);
            Alert.alert("Error", "No se pudo enviar tu propuesta. Intenta más tarde.");
            setLoading(false); // Detener la carga en caso de error
        }
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <ScrollView
                        contentContainerStyle={{ flexGrow: 1 }}
                        keyboardShouldPersistTaps="handled"
                    >
                        <Box p="$6">
                            <HStack alignItems="center" space="md" mb="$6">
                                <Icon as={Inbox} size="xl" color={COLOR_BASE} />
                                <VStack>
                                    <Heading size="3xl" color={COLOR_BASE}>Buzón</Heading>
                                    <Text color={COLOR_TEXT_MUTED}>Quejas, sugerencias o comentarios.</Text>
                                </VStack>
                            </HStack>

                            <Box bg="$white" rounded="$2xl" p="$6" shadow="1">
                                {loadingProfile ? (
                                    <HStack space="md" alignItems="center" mb="$4">
                                        <Spinner />
                                        <Text color="$coolGray500">Cargando tu perfil...</Text>
                                    </HStack>
                                ) : (
                                    <HStack space="md" alignItems="center" mb="$4">
                                        <Avatar size="md" bg="#E0F252">
                                            <AvatarImage source={{ uri: userProfile?.photoUrl }} alt={userProfile?.name} />
                                            <AvatarFallbackText color='#05261A'>
                                                {userProfile?.name ? userProfile.name.substring(0, 2).toUpperCase() : 'U'}
                                            </AvatarFallbackText>
                                        </Avatar>
                                        <Heading size="md">{userProfile?.name || 'Colono'}</Heading>
                                    </HStack>
                                )}

                                <FormControl>
                                    <Textarea
                                        size="lg"
                                        borderWidth="$0"
                                        bg="$coolGray50"
                                        rounded="$lg"
                                        h={200}
                                    >
                                        <TextareaInput
                                            placeholder="Escribe tu mensaje aquí..."
                                            value={message}
                                            onChangeText={setMessage}
                                            multiline
                                            role="textbox"
                                        />
                                    </Textarea>
                                </FormControl>

                                {images.length > 0 && (
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 16 }}>
                                        <HStack space="md">
                                            {images.map((image, index) => (
                                                <Box key={index}>
                                                    <Image source={{ uri: image.uri }} alt={`preview ${index}`} w={100} h={100} rounded="$lg" />
                                                    <Pressable
                                                        onPress={() => handleRemoveImage(index)}
                                                        position="absolute" top={-8} right={-8} bg="$black" rounded="$full" p="$1.5"
                                                        shadow="2"
                                                    >
                                                        <Icon as={X} size="sm" color="white" />
                                                    </Pressable>
                                                </Box>
                                            ))}
                                        </HStack>
                                    </ScrollView>
                                )}

                                <HStack borderTopWidth="$1" borderColor="$coolGray200" mt="$6" pt="$4">
                                    <Button variant="link" onPress={handleImagePick}>
                                        <ButtonIcon as={Camera} color={COLOR_TEXT_MUTED} />
                                        <ButtonText ml="$2" color={COLOR_TEXT_MUTED}>Añadir Fotos</ButtonText>
                                    </Button>
                                </HStack>
                            </Box>

                            <Button
                                size="lg"
                                bg={COLOR_BASE}
                                rounded="$lg"
                                mt="$6"
                                onPress={handleSubmit}
                                isDisabled={loading || message.trim().length < 10}
                            >
                                {loading && <ButtonSpinner color={COLOR_ACCENT} />}
                                <ButtonIcon as={Send} color={COLOR_ACCENT} mr="$2" />
                                <ButtonText color={COLOR_ACCENT} fontWeight="$bold">
                                    {loading ? "Enviando..." : "Enviar Mensaje"}
                                </ButtonText>
                            </Button>
                        </Box>
                    </ScrollView>
                </TouchableWithoutFeedback>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}