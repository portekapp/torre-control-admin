import { db } from '@/app/utils/firebaseClient';
import { useFocusEffect } from 'expo-router';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Linking, SafeAreaView } from 'react-native';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import { useAuth } from '@/app/context/AuthContext';
import {
    Box,
    Heading,
    HStack,
    Icon,
    Pressable,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { BellOff, BellRing, Paperclip, Pin } from 'lucide-react-native';

moment.locale('es');

// --- COMPONENTE DE TARJETA DE AVISO REDISEÑADO ---
const NoticeItem = ({ item }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    const handleOpenFile = async () => {
        if (item.fileUrl) {
            const supported = await Linking.canOpenURL(item.fileUrl);
            if (supported) {
                await Linking.openURL(item.fileUrl);
            } else {
                Alert.alert("Error", `No se puede abrir esta URL: ${item.fileUrl}`);
            }
        }
    };

    return (
        <Box bg="$white" rounded="$2xl" p="$5" mb="$4" shadow="1">
            <VStack space="md">
                <HStack justifyContent="space-between" alignItems="center">
                    <HStack alignItems="center" space="sm">
                        {item.isPinned && <Icon as={Pin} color="$blue600" size="sm" />}
                        <Text size="sm" color="$coolGray500">
                            {moment(item.publishDate).format('D [de] MMMM, YYYY')}
                        </Text>
                    </HStack>
                    <Text size="sm" color="$coolGray400">{moment(item.publishDate).fromNow()}</Text>
                </HStack>

                <Heading size="lg">{item.title}</Heading>

                <Text
                    size="md"
                    color="$coolGray600"
                    lineHeight="$md"
                    numberOfLines={isExpanded ? undefined : 3}
                >
                    {item.detail}
                </Text>

                <HStack justifyContent="space-between" alignItems="center" mt="$2">
                    {item.fileUrl && (
                        <Pressable onPress={handleOpenFile}>
                            <HStack alignItems="center" space="sm">
                                <Icon as={Paperclip} size="sm" color="$blue600" />
                                <Text color="$blue600" fontWeight="$medium" size="sm">Ver Archivo Adjunto</Text>
                            </HStack>
                        </Pressable>
                    )}
                </HStack>
            </VStack>
        </Box>
    );
};

// --- COMPONENTE SKELETON PARA ESTADO DE CARGA ---
const NoticeSkeleton = () => (
    <Box bg="$white" rounded="$2xl" p="$5" mb="$4">
        <VStack space="md">
            <HStack justifyContent="space-between">
                <Box bg="$coolGray200" h="$4" w="$1/3" rounded="$full" />
                <Box bg="$coolGray200" h="$4" w="$1/4" rounded="$full" />
            </HStack>
            <Box bg="$coolGray200" h="$6" w="90%" rounded="$full" />
            <VStack space="sm">
                <Box bg="$coolGray100" h="$4" w="100%" rounded="$full" />
                <Box bg="$coolGray100" h="$4" w="100%" rounded="$full" />
                <Box bg="$coolGray100" h="$4" w="70%" rounded="$full" />
            </VStack>
        </VStack>
    </Box>
);

export default function AvisosScreen() {
    const [notices, setNotices] = useState([]);
    const [loading, setLoading] = useState(true);
    const { userData } = useAuth();

    const fetchNotices = async () => {
        setLoading(true);
        try {
            const now = new Date();
            const q = query(
                collection(db, 'notices'),
                where('publishDate', '<=', now),
                where('fraccionamientoId', '==', userData?.fraccionamientoId),
                orderBy('publishDate', 'desc')
            );
            const snapshot = await getDocs(q);

            const allPublishedNotices = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id, ...data,
                    publishDate: data.publishDate?.toDate(),
                    expiryDate: data.expiryDate?.toDate(),
                };
            });

            const activeNotices = allPublishedNotices.filter(notice =>
                !notice.expiryDate || moment(notice.expiryDate).isAfter(now)
            );

            activeNotices.sort((a, b) => {
                if (a.isPinned !== b.isPinned) {
                    return a.isPinned ? -1 : 1;
                }
                return 0;
            });

            setNotices(activeNotices);
        } catch (error) {
            console.error("Error fetching notices:", error);
            Alert.alert("Error", "No se pudieron cargar los avisos");
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(useCallback(() => { fetchNotices(); }, []));

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <Box p="$6">
                <HStack alignItems="center" space="md">
                    <Icon as={BellRing} size="xl" color="$black" />
                    <VStack>
                        <Heading size="3xl">Avisos</Heading>
                        <Text color="$coolGray500">Comunicados importantes del residencial.</Text>
                    </VStack>
                </HStack>
            </Box>

            <FlatList
                data={loading ? [1, 2, 3] : notices} // Renderiza skeletons si está cargando
                keyExtractor={(item, index) => loading ? `skeleton-${index}` : item.id}
                renderItem={({ item }) => loading ? <NoticeSkeleton /> : <NoticeItem item={item} />}
                ListEmptyComponent={
                    !loading && (
                        <Box bg="$white" rounded="$2xl" p="$8" m="$4" alignItems="center">
                            <Icon as={BellOff} size="xl" color="$coolGray300" />
                            <Heading size="md" mt="$4">No hay avisos nuevos</Heading>
                            <Text textAlign="center" mt="$2" color="$coolGray500">
                                Cuando la administración publique un comunicado, aparecerá aquí.
                            </Text>
                        </Box>
                    )
                }
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
                showsVerticalScrollIndicator={false}
            />
        </SafeAreaView>
    );
}