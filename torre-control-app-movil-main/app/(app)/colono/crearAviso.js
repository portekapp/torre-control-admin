import { useAuth } from '@/app/context/AuthContext';
import { db, storage } from '@/app/utils/firebaseClient';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useGlobalSearchParams, useRouter } from 'expo-router';
import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Actionsheet, ActionsheetBackdrop, ActionsheetContent, ActionsheetItem, ActionsheetItemText,
    Avatar, AvatarFallbackText, AvatarImage,
    Box,
    Button,
    ButtonIcon,
    ButtonSpinner,
    ButtonText,
    Divider,
    FormControl,
    Heading,
    HStack,
    Icon,
    Image,
    Input, InputField,
    Pressable,
    Spinner,
    Text,
    Textarea, TextareaInput,
    VStack
} from '@gluestack-ui/themed';
import { ArrowLeft, Camera, DollarSign, Library, Phone, Tag, X } from 'lucide-react-native';

// --- CONSTANTES DE COLOR ---
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";
const COLOR_TEXT_MUTED = "#6E6E73";

export default function CrearAvisoScreen() {
    const { user, userData } = useAuth();
    const router = useRouter();
    const params = useGlobalSearchParams();
    const isEditing = !!params.editPostId;
    const [originalPost, setOriginalPost] = useState(null);
    const [loadingPost, setLoadingPost] = useState(isEditing);

    const [userProfile, setUserProfile] = useState(null);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [price, setPrice] = useState('');
    const [contactInfo, setContactInfo] = useState('');
    const [newImages, setNewImages] = useState([]);
    const [existingImageUrls, setExistingImageUrls] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isImageActionsheetOpen, setIsImageActionsheetOpen] = useState(false);

    useFocusEffect(useCallback(() => {
        const fetchUserProfile = async () => {
            if (user) {
                const userDoc = await getDoc(doc(db, 'users', user.uid));
                if (userDoc.exists()) {
                    setUserProfile(userDoc.data());
                }
            }
        };
        fetchUserProfile();
    }, [user]));

    useEffect(() => {
        if (isEditing && params.editPostId) {
            const fetchPostData = async () => {
                setLoadingPost(true);
                try {
                    const postRef = doc(db, 'marketplace', params.editPostId);
                    const postSnap = await getDoc(postRef);
                    if (postSnap.exists()) {
                        const data = postSnap.data();
                        setTitle(data.title);
                        setDescription(data.description);
                        setPrice(data.price);
                        setContactInfo(data.contactInfo);
                        setExistingImageUrls(data.imageUrls || []);
                        setOriginalPost(data);
                    } else {
                        Alert.alert("Error", "No se encontró la publicación para editar.");
                        router.push("/(app)/colono/avisoOportuno");
                    }
                } catch (error) {
                    console.error("Error al cargar post:", error);
                } finally {
                    setLoadingPost(false);
                }
            };
            fetchPostData();
        }
    }, [params.editPostId, isEditing]);

    const handleImagePick = async (type) => {
        setIsImageActionsheetOpen(false);
        let result;
        if (type === 'camera') {
            const cameraStatus = await ImagePicker.requestCameraPermissionsAsync();
            if (cameraStatus.status !== 'granted') {
                Alert.alert('Permiso denegado', 'Necesitamos acceso a tu cámara para tomar una foto.');
                return;
            }
            result = await ImagePicker.launchCameraAsync({
                allowsEditing: false,
                quality: 0.7,
            });
        } else {
            const libraryStatus = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (libraryStatus.status !== 'granted') {
                Alert.alert('Permiso denegado', 'Necesitamos acceso a tu galería para añadir fotos.');
                return;
            }
            result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsMultipleSelection: true,
                quality: 0.7,
            });
        }
        if (!result.canceled) {
            if (result.assets) {
                setNewImages(prev => [...prev, ...result.assets]);
            }
        }
    };

    const handleRemoveNewImage = (index) => {
        setNewImages(prev => prev.filter((_, i) => i !== index));
    };

    const handleRemoveExistingImage = (url) => {
        setExistingImageUrls(prev => prev.filter(imgUrl => imgUrl !== url));
    };

    const uploadImageAsync = async (uri) => {
        const response = await fetch(uri);
        const blob = await response.blob();
        const storageRef = ref(storage, `marketplace_photos/${Date.now()}_${user.uid}`);
        await uploadBytes(storageRef, blob);
        return await getDownloadURL(storageRef);
    };

    const handleSubmit = async () => {
        if (!description.trim() && !title.trim()) {
            Alert.alert("Publicación vacía", "Debes escribir un título o una descripción.");
            return;
        }
        setLoading(true);
        try {
            const newImageUrls = [];
            for (const image of newImages) {
                const url = await uploadImageAsync(image.uri);
                newImageUrls.push(url);
            }
            const finalImageUrls = [...existingImageUrls, ...newImageUrls];
            const dataToSave = {
                userId: user.uid,
                userName: userProfile?.name || user.email,
                userPhotoUrl: userProfile?.photoUrl || null,
                title: title.trim() || 'Aviso General',
                fraccionamientoId: userData.fraccionamientoId,
                description: description.trim(),
                price: price.trim() || 'A tratar',
                contactInfo: contactInfo.trim(),
                imageUrls: finalImageUrls,
                updatedAt: serverTimestamp(),
            };

            if (isEditing) {
                const postRef = doc(db, 'marketplace', params.editPostId);
                await updateDoc(postRef, dataToSave);
                const imagesToRemove = originalPost.imageUrls.filter(url => !existingImageUrls.includes(url));
                for (const url of imagesToRemove) {
                    try { await deleteObject(ref(storage, url)); } catch (storageError) { console.error("Error al eliminar imagen de storage:", storageError); }
                }
                Alert.alert("Aviso Actualizado", "Tu aviso ha sido modificado con éxito.", [
                    { text: "OK", onPress: () => router.back() }
                ]);
            } else {
                dataToSave.createdAt = serverTimestamp();
                await addDoc(collection(db, 'marketplace'), dataToSave);
                Alert.alert("Aviso Publicado", "Tu aviso ya está visible para los demás colonos.", [
                    { text: "OK", onPress: () => router.back() }
                ]);
            }
        } catch (error) {
            console.error("Error al publicar aviso: ", error);
            Alert.alert("Error", "No se pudo publicar tu aviso.");
        } finally {
            setLoading(false);
        }
    };

    if (loadingPost) {
        return <Box flex={1} justifyContent="center" alignItems="center"><Spinner size="large" /></Box>;
    }

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
            {/* --- MANEJO DE TECLADO CORREGIDO --- */}
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0} // Ajusta este valor si el header es más alto o más bajo
            >
                <HStack px="$6" pt="$6" pb="$4" alignItems="center" justifyContent="space-between" borderBottomWidth="$1" borderColor="$coolGray100">
                    <Pressable onPress={() => router.back()} p="$2">
                        <Icon as={ArrowLeft} size="xl" color="$coolGray800" />
                    </Pressable>
                    <Heading size="lg" color={COLOR_BASE}>{isEditing ? "Editar Aviso" : "Crear Aviso"}</Heading>
                    <Button size="sm" bg={COLOR_BASE} rounded="$lg" onPress={handleSubmit} isDisabled={loading}>
                        {loading && <ButtonSpinner color={COLOR_ACCENT} />}
                        <ButtonText color={COLOR_ACCENT}>{isEditing ? "Guardar" : "Publicar"}</ButtonText>
                    </Button>
                </HStack>

                <ScrollView
                    contentContainerStyle={{ flexGrow: 1 }}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag" // <-- SOLUCIÓN: Cierra el teclado al hacer scroll
                >
                    <Box p="$6" pt="$4">
                        <HStack space="md" alignItems="center" mb="$4">
                            <Avatar size="md">
                                <AvatarImage source={{ uri: userProfile?.photoUrl }} alt={userProfile?.name} />
                                <AvatarFallbackText>{userProfile?.name ? userProfile.name.substring(0, 2).toUpperCase() : 'U'}</AvatarFallbackText>
                            </Avatar>
                            <Text fontWeight="$bold">{userProfile?.name || 'Cargando...'}</Text>
                        </HStack>

                        <FormControl>
                            <Textarea size="md" bg="$coolGray50" rounded="$lg" h={150} borderWidth="$1" borderColor="$coolGray200" sx={{ ":focus": { borderColor: "$black" } }}>
                                <TextareaInput
                                    placeholder="¿Qué quieres compartir con tus vecinos?"
                                    value={description}
                                    onChangeText={setDescription}
                                    multiline
                                    role="textbox"
                                />
                            </Textarea>
                        </FormControl>

                        <Button variant="outline" action="secondary" onPress={() => setIsImageActionsheetOpen(true)} my="$4" borderColor="$coolGray300">
                            <ButtonIcon as={Camera} color={COLOR_TEXT_MUTED} />
                            <ButtonText ml="$2" color={COLOR_TEXT_MUTED}>Añadir Fotos</ButtonText>
                        </Button>

                        {(existingImageUrls.length > 0 || newImages.length > 0) && (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                                <HStack space="md">
                                    {existingImageUrls.map((url, index) => (
                                        <Box key={`existing-${index}`}>
                                            <Image source={{ uri: url }} alt={`existing ${index}`} w={100} h={100} rounded="$lg" />
                                            <Pressable
                                                onPress={() => handleRemoveExistingImage(url)}
                                                position="absolute" top={-8} right={-8} bg="$black" rounded="$full" p="$1.5" shadow="2"
                                            >
                                                <Icon as={X} size="sm" color="white" />
                                            </Pressable>
                                        </Box>
                                    ))}
                                    {newImages.map((image, index) => (
                                        <Box key={`new-${index}`}>
                                            <Image source={{ uri: image.uri }} alt={`preview ${index}`} w={100} h={100} rounded="$lg" />
                                            <Pressable
                                                onPress={() => handleRemoveNewImage(index)}
                                                position="absolute" top={-8} right={-8} bg="$black" rounded="$full" p="$1.5" shadow="2"
                                            >
                                                <Icon as={X} size="sm" color="white" />
                                            </Pressable>
                                        </Box>
                                    ))}
                                </HStack>
                            </ScrollView>
                        )}

                        <Divider my="$4" />

                        {/* --- INPUTS REDISEÑADOS --- */}
                        <VStack space="lg">
                            <Input variant="outline" size="lg" rounded="$lg" bg="$coolGray50" borderWidth="$1" borderColor="$coolGray200" sx={{ ":focus": { borderColor: "$black" } }}>
                                <Icon as={Tag} size="md" color="$coolGray400" ml="$3" />
                                <InputField placeholder="Título (Ej: Venta de Garaje)" value={title} onChangeText={setTitle} />
                            </Input>
                            <Input variant="outline" size="lg" rounded="$lg" bg="$coolGray50" borderWidth="$1" borderColor="$coolGray200" sx={{ ":focus": { borderColor: "$black" } }}>
                                <Icon as={DollarSign} size="md" color="$coolGray400" ml="$3" />
                                <InputField placeholder="Precio (Ej: $500, A tratar)" value={price} onChangeText={setPrice} />
                            </Input>
                            <Input variant="outline" size="lg" rounded="$lg" bg="$coolGray50" borderWidth="$1" borderColor="$coolGray200" sx={{ ":focus": { borderColor: "$black" } }}>
                                <Icon as={Phone} size="md" color="$coolGray400" ml="$3" />
                                <InputField placeholder="Información de Contacto *" value={contactInfo} onChangeText={setContactInfo} keyboardType="number-pad" />
                            </Input>
                            <Divider />
                        </VStack>
                    </Box>
                </ScrollView>


            </KeyboardAvoidingView>

            <Actionsheet isOpen={isImageActionsheetOpen} onClose={() => setIsImageActionsheetOpen(false)}>
                <ActionsheetBackdrop />
                <ActionsheetContent bg="$white">
                    <ActionsheetItem onPress={() => handleImagePick('camera')}>
                        <Icon as={Camera} mr="$3" size="md" color="$coolGray800" />
                        <ActionsheetItemText>Tomar Foto</ActionsheetItemText>
                    </ActionsheetItem>
                    <ActionsheetItem onPress={() => handleImagePick('gallery')}>
                        <Icon as={Library} mr="$3" size="md" color="$coolGray800" />
                        <ActionsheetItemText>Elegir de la Galería</ActionsheetItemText>
                    </ActionsheetItem>
                    <ActionsheetItem onPress={() => setIsImageActionsheetOpen(false)}>
                        <Icon as={X} mr="$3" color="$coolGray500" />
                        <ActionsheetItemText color="$coolGray500">Cancelar</ActionsheetItemText>
                    </ActionsheetItem>
                </ActionsheetContent>
            </Actionsheet>


        </SafeAreaView>
    );
}