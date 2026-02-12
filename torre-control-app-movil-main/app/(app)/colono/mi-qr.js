import { useAuth } from '@/app/context/AuthContext';
import { db } from '@/app/utils/firebaseClient';
import { useRouter } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getFraccionamientoNameById } from '@/app/utils/fraccionamientoUtils';
import {
    Avatar, AvatarFallbackText, AvatarImage,
    Box,
    Heading,
    HStack,
    Icon,
    Pressable,
    Spinner,
    Text
} from '@gluestack-ui/themed';
import { Building, Home, X } from 'lucide-react-native';

const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";


export default function MiQrScreen() {
    const { user, userData } = useAuth();
    const router = useRouter();
    const [userProfile, setUserProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [fraccionamientoName, setFraccionamientoName] = useState("")

    useEffect(() => {
        const fetchUserProfile = async () => {
            if (user) {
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
            }
        };
        fetchUserProfile();
    }, [user]);

    if (loading || !user) {
        return (
            <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'white' }}>
                <Spinner size="large" />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: COLOR_BASE }}>
            <Pressable position="absolute" top="$12" right="$6" zIndex={1} onPress={() => router.back()} p="$2">
                <Icon as={X} size="xl" color={COLOR_ACCENT} />
            </Pressable>

            <Box flex={1} justifyContent="center" alignItems="center" p="$8">
                <Box bg="$white" rounded="$3xl" p="$8" alignItems="center" shadow="3" w="100%">
                    <Avatar bg={COLOR_ACCENT} size="xl" mb="$4">
                        <AvatarImage source={{ uri: userProfile?.photoUrl }} alt={userProfile?.name} />
                        <AvatarFallbackText color={"#fff"} fontWeight="$bold">
                            {userProfile?.name ? userProfile.name.substring(0, 2).toUpperCase() : user.email.substring(0, 2).toUpperCase()}
                        </AvatarFallbackText>
                    </Avatar>

                    <Heading size="xl" color={COLOR_BASE}>{userProfile?.name}</Heading>
                    <Icon as={Home} color="#05261A" />
                    <Text color="$coolGray500" mb="$3">{userProfile?.houseNumbers?.join(', ') || user.email}</Text>

                    {userData?.fraccionamientoId && (
                        <HStack
                            space="sm"
                            alignItems="center"
                            bg="$coolGray100"
                            px="$3"
                            mb="$3"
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
                    <Box bg="$white" p="$4" rounded="$lg" borderWidth="$1" borderColor="$coolGray100">
                        <QRCode
                            value={user.uid} // El QR contiene el ID de usuario
                            size={220}
                            color={PRIMARY_COLOR}
                        />
                    </Box>

                    <Text textAlign="center" color="$coolGray500" mt="$6">
                        Presenta este código al guardia para registrar tu entrada o salida.
                    </Text>
                </Box>
            </Box>
        </SafeAreaView>
    );
}
// Defino los colores aquí por si los necesitas en otro lado
const PRIMARY_COLOR = '#000000';