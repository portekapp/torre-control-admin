import { useAuth } from '@/app/context/AuthContext';
import { db, storage } from '@/app/utils/firebaseClient';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import { Link, useFocusEffect } from 'expo-router';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import React, { useCallback, useState } from 'react';
import { Alert, Platform, SafeAreaView, ScrollView } from 'react-native';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import { getFraccionamientoNameById } from '@/app/utils/fraccionamientoUtils';
import {
    Avatar, AvatarFallbackText, AvatarImage,
    Box, Button, ButtonIcon, ButtonText,
    Heading, HStack, Icon, Pressable, Spinner,
    Text, VStack
} from '@gluestack-ui/themed';
import {
    BellOff,
    BellRing,
    Building,
    CalendarCheck, Camera, ChevronRight, FileText, Home, Inbox, LogOut,
    Megaphone, Package,
    Store, UserCog
} from 'lucide-react-native';

// --- CONSTANTES DE COLOR ---
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";

// Configuración inicial de notificaciones
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

// --- FUNCIÓN DE REGISTRO DE PUSH NOTIFICATIONS ---
async function registerForPushNotificationsAsync(user) {
    if (Platform.OS === 'web' || !Device.isDevice) {
        return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== 'granted') {
        Alert.alert('Permiso Denegado', 'No se concedió permiso para recibir notificaciones push.');
        return null;
    }

    const projectId = Constants.easConfig?.projectId || Constants.manifest?.extra?.eas?.projectId;

    if (!projectId) {
        Alert.alert('Error de Configuración', 'No se encontró el ID del proyecto de Expo.');
        return null;
    }

    try {
        const token = (await Notifications.getExpoPushTokenAsync({
            projectId: projectId
        })).data;

        return token;
    } catch (e) {
        console.error("Error al obtener token de Expo:", e);
        Alert.alert("Error", "Fallo al obtener el token de notificación.");
        return null;
    }
}

// --- COMPONENTE MenuItem ---
const MenuItem = ({ href, icon, label }) => (
    <Link href={href} asChild>
        <Pressable>
            <HStack bg="$white" p="$5" rounded="$xl" alignItems="center" justifyContent="space-between" sx={{ ":active": { bg: "$coolGray100" } }} shadow="1">
                <HStack alignItems="center" space="md">
                    <Box bg={COLOR_ACCENT} p="$2.5" rounded="$lg">
                        <Icon as={icon} color={COLOR_BASE} size="md" />
                    </Box>
                    <Text size="md" fontWeight="$medium" color={COLOR_BASE}>{label}</Text>
                </HStack>
                <Icon as={ChevronRight} color="$coolGray400" />
            </HStack>
        </Pressable>
    </Link>
);

export default function PerfilScreen() {

    // Dentro de un useEffect o función async
    const { user, userData, logout } = useAuth();

    const [fraccionamientoName, setFraccionamientoName] = useState("")
    const [userProfile, setUserProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const [isUpdatingPush, setIsUpdatingPush] = useState(false);

    const fetchUserProfile = async () => {
        if (!user) return;
        setLoading(true);
        try {
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (userDoc.exists()) {
                setUserProfile(userDoc.data());
                const nombreF = await getFraccionamientoNameById(userData?.fraccionamientoId);
                setFraccionamientoName(nombreF)

            }
        } catch (error) {
            console.error("Error al obtener el perfil:", error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(useCallback(() => { fetchUserProfile(); }, [user]));

    const uploadImageAsync = async (uri) => {
        const response = await fetch(uri);
        const blob = await response.blob();
        const storageRef = ref(storage, `profile_photos/${user.uid}`);
        await uploadBytes(storageRef, blob);
        return await getDownloadURL(storageRef);
    };

    const handlePhotoChange = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permiso denegado', 'Necesitamos acceso a tu galería para cambiar la foto.');
            return;
        }

        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.5,
        });

        if (!result.canceled) {
            setIsUploading(true);
            try {
                const uploadUrl = await uploadImageAsync(result.assets[0].uri);
                const userRef = doc(db, 'users', user.uid);
                await updateDoc(userRef, { photoUrl: uploadUrl });
                setUserProfile(prev => ({ ...prev, photoUrl: uploadUrl }));
            } catch (error) {
                console.error("Error al subir foto:", error);
                Alert.alert('Error', 'No se pudo actualizar la foto de perfil.');
            } finally {
                setIsUploading(false);
            }
        }
    };

    const handleLogout = async () => {
        try {
            await logout();
        } catch (error) {
            Alert.alert("Error", "No se pudo cerrar la sesión correctamente.");
        }
    };

    // --- LÓGICA DE NOTIFICACIONES ---
    const handleToggleNotifications = async () => {
        if (!user) return;
        setIsUpdatingPush(true);

        try {
            const currentToken = userProfile?.pushToken;
            const userRef = doc(db, 'users', user.uid);

            if (currentToken) {
                await updateDoc(userRef, { pushToken: null });
                setUserProfile(prev => ({ ...prev, pushToken: null }));
                Alert.alert("Notificaciones", "Notificaciones desactivadas correctamente.");

            } else {
                const token = await registerForPushNotificationsAsync(user);
                if (token) {
                    await updateDoc(userRef, { pushToken: token });
                    setUserProfile(prev => ({ ...prev, pushToken: token }));
                    await sendTestNotification(token);
                }
            }
        } catch (error) {
            console.error("Error en Push:", error);
            Alert.alert("Error", "No se pudo cambiar la configuración de notificaciones.");
        } finally {
            setIsUpdatingPush(false);
        }
    };

    const sendTestNotification = async (pushToken) => {
        const message = {
            to: pushToken,
            sound: 'default',
            title: '🎉 Éxito!',
            body: 'Has activado las notificaciones correctamente.',
            data: { someData: 'goes here' },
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

    // --- LISTA DE MENÚ ---
    const menuItems = [
        {
            label: userProfile?.pushToken ? "Notificaciones Activas" : "Activar Notificaciones",
            icon: userProfile?.pushToken ? BellRing : BellOff,
            onPress: handleToggleNotifications,
            loading: isUpdatingPush,
            isPushItem: true
        },
        { href: "/colono/avisoOportuno", icon: Store, label: "Aviso Oportuno" },
        { href: "/colono/mis-reservas", icon: CalendarCheck, label: "Mis Reservas" },
        { href: "/colono/solicitudes-reparto", icon: Package, label: "Reparto" },
        { href: "/colono/mis-propiedades", icon: Home, label: "Mis Propiedades" },
        { href: "/colono/sanciones", icon: FileText, label: "Mis Sanciones" },
        { href: "/colono/avisos", icon: Megaphone, label: "Avisos" },
        { href: "/colono/buzon", icon: Inbox, label: "Buzón de Propuestas" },
        { href: "/colono/editar-perfil", icon: UserCog, label: "Editar Perfil" },
    ];

    const RenderMenuItem = ({ item }) => {
        if (item.isPushItem) {
            return (
                <Pressable onPress={item.onPress} disabled={item.loading} mb="$4">
                    <HStack
                        bg={item.loading ? '$coolGray200' : '$white'}
                        p="$5" rounded="$xl"
                        alignItems="center"
                        justifyContent="space-between"
                        sx={{ ":active": { bg: "$coolGray100" } }}
                        shadow="1"
                    >
                        <HStack alignItems="center" space="md">
                            <Box bg={item.loading ? '$coolGray300' : COLOR_ACCENT} p="$2.5" rounded="$lg">
                                {item.loading ? (
                                    <Spinner size="small" color={COLOR_BASE} />
                                ) : (
                                    <Icon as={item.icon} color={COLOR_BASE} size="md" />
                                )}
                            </Box>
                            <Text size="md" fontWeight="$medium" color={COLOR_BASE}>
                                {item.loading ? "Actualizando..." : item.label}
                            </Text>
                        </HStack>
                        <Icon as={ChevronRight} color="$coolGray400" />
                    </HStack>
                </Pressable>
            );
        }

        return <MenuItem {...item} />;
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <ScrollView>
                <Box p="$6">
                    <Heading size="3xl" mb="$8" color={COLOR_BASE}>Mi Perfil</Heading>

                    <Box bg="$white" rounded="$2xl" p="$6" shadow="2" alignItems="center">
                        {loading ? <Spinner size="large" /> : (
                            <>
                                <Pressable onPress={handlePhotoChange} disabled={isUploading}>
                                    <Avatar bg={COLOR_ACCENT} size="2xl" mb="$4">
                                        <AvatarImage source={{ uri: userProfile?.photoUrl }} alt={userProfile?.name} />
                                        <AvatarFallbackText color="#fff">
                                            {userProfile?.name ? userProfile.name.substring(0, 2).toUpperCase() : user?.email.substring(0, 2).toUpperCase()}
                                        </AvatarFallbackText>
                                    </Avatar>
                                    {isUploading ? (
                                        <Box position="absolute" top={0} left={0} right={0} bottom={0} justifyContent="center" alignItems="center" bg="rgba(255,255,255,0.7)" rounded="$full">
                                            <Spinner />
                                        </Box>
                                    ) : (
                                        <Box position="absolute" bottom="$2" right="$2" bg="$black" rounded="$full" p="$2" borderWidth="$2" borderColor="$white">
                                            <Icon as={Camera} size="sm" color="white" />
                                        </Box>
                                    )}
                                </Pressable>

                                <Heading size="xl" color={COLOR_BASE}>{userProfile?.name || 'Nombre no disponible'}</Heading>
                                <Text color="$coolGray500" mt="$1">{user?.email}</Text>

                                {/* --- NUEVO: LABEL DE FRACCIONAMIENTO --- */}
                                {userProfile?.fraccionamientoId && (
                                    <HStack
                                        space="sm"
                                        alignItems="center"
                                        mt="$3"
                                        bg="$coolGray100"
                                        px="$3"
                                        py="$1.5"
                                        rounded="$full"
                                        borderColor="$coolGray200"
                                        borderWidth="$1"
                                    >
                                        <Icon as={Building} size="xs" color={COLOR_BASE} />
                                        <Text size="xs" color={COLOR_BASE} fontWeight="bold">
                                            {fraccionamientoName}
                                        </Text>
                                    </HStack>
                                )}
                            </>
                        )}
                    </Box>

                    <VStack space="md" mt="$8">
                        {menuItems.map((item) => (
                            <RenderMenuItem key={item.label} item={item} />
                        ))}
                    </VStack>

                    <Button variant="solid" action="negative" onPress={handleLogout} mt="$10" rounded="$lg" size="lg">
                        <ButtonIcon as={LogOut} mr="$2" />
                        <ButtonText>Cerrar Sesión</ButtonText>
                    </Button>
                </Box>
            </ScrollView>
        </SafeAreaView>
    );
}