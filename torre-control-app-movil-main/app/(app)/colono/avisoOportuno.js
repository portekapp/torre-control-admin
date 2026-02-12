import { useAuth } from '@/app/context/AuthContext';
import { db, storage } from '@/app/utils/firebaseClient';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { collection, deleteDoc, doc, getDocs, orderBy, query, where } from 'firebase/firestore';
import { deleteObject, ref } from 'firebase/storage';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Linking, SafeAreaView, ScrollView } from 'react-native';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Actionsheet, ActionsheetBackdrop, ActionsheetContent, ActionsheetItem, ActionsheetItemText,
    Avatar, AvatarFallbackText, AvatarImage,
    Badge, BadgeText,
    Box,
    Button,
    ButtonGroup,
    ButtonIcon,
    ButtonText,
    Heading,
    HStack,
    Icon,
    Image,
    Pressable,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { Edit, MoreVertical, Newspaper, Phone, Plus, Trash2, X } from 'lucide-react-native';

moment.locale('es');

// --- CONSTANTES DE COLOR ---
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";
const COLOR_TEXT_MUTED = "#6E6E73";

// --- COMPONENTE SKELETON (DEFINIDO FUERA) ---
const AvisoSkeleton = () => (
    <Box bg="$white" rounded="$2xl" p="$4" mb="$4" shadow="1">
        <HStack space="md" alignItems="center">
            <Box bg="$coolGray200" h="$12" w="$12" rounded="$full" />
            <VStack>
                <Box bg="$coolGray300" h="$4" w="$32" rounded="$full" />
                <Box bg="$coolGray200" h="$3" w="$20" rounded="$full" mt="$2" />
            </VStack>
        </HStack>
        <Box bg="$coolGray200" h="$4" w="80%" rounded="$full" mt="$4" />
        <Box bg="$coolGray100" h="$24" w="100%" rounded="$lg" mt="$3" />
    </Box>
);

// --- COMPONENTE DE TARJETA DE AVISO (DEFINIDO FUERA) ---
const AvisoItem = React.memo(({ item, isOwner, onEdit, onDelete }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isActionsOpen, setIsActionsOpen] = useState(false);

    const handleContact = async () => {
        if (!item.contactInfo) return;
        let url = item.contactInfo.includes('@') ? `mailto:${item.contactInfo}` : `tel:${item.contactInfo}`;
        const supported = await Linking.canOpenURL(url);
        if (supported) {
            await Linking.openURL(url);
        } else {
            Alert.alert("No se puede abrir", `No se pudo contactar a: ${item.contactInfo}`);
        }
    };

    return (
        <>
            <Box bg="$white" rounded="$2xl" mb="$4" shadow="1" borderWidth="$1" borderColor="$coolGray100">
                <HStack p="$4" space="md" alignItems="center" justifyContent="space-between">
                    <HStack space="md" alignItems="center" flex={1}>
                        <Avatar size="md">
                            <AvatarImage source={{ uri: item.userPhotoUrl }} alt={item.userName} />
                            <AvatarFallbackText>{item.userName?.substring(0, 2).toUpperCase()}</AvatarFallbackText>
                        </Avatar>
                        <VStack flex={1}>
                            <Text fontWeight="$bold">{item.userName}</Text>
                            <Text size="xs" color="$coolGray400">{moment(item.createdAt?.toDate()).fromNow()}</Text>
                        </VStack>
                    </HStack>

                    {isOwner && (
                        <Pressable onPress={() => setIsActionsOpen(true)} p="$2" hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
                            <Icon as={MoreVertical} color="$coolGray500" />
                        </Pressable>
                    )}
                </HStack>

                <VStack px="$4" pb="$4">
                    <Heading size="md" mb="$2">{item.title}</Heading>
                    {item.description.length > 0 && (
                        <Text
                            size="md"
                            color="$coolGray600"
                            isTruncated={!isExpanded}
                            numberOfLines={isExpanded ? undefined : 3}
                        >
                            {item.description}
                        </Text>
                    )}
                    {item.description.length > 100 && (
                        <Pressable onPress={() => setIsExpanded(!isExpanded)} mt="$2">
                            <Text color="$blue600" fontWeight="$medium">
                                {isExpanded ? 'Ver menos' : 'Ver más'}
                            </Text>
                        </Pressable>
                    )}
                </VStack>

                {item.imageUrls && item.imageUrls.length > 0 && (
                    item.imageUrls.length === 1 ? (
                        <Image source={{ uri: item.imageUrls[0] }} alt="Aviso" w="$full" h={250} />
                    ) : (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingLeft: 16, paddingBottom: 16 }}>
                            <HStack space="sm">
                                {item.imageUrls.map((url, index) => (
                                    <Image key={index} source={{ uri: url }} alt={`img-${index}`} w={150} h={150} rounded="$lg" />
                                ))}
                            </HStack>
                        </ScrollView>
                    )
                )}

                <HStack justifyContent="space-between" alignItems="center" p="$4" borderTopWidth="$1" borderColor="$coolGray100">
                    {item.price && item.price !== 'A tratar' && (
                        <Badge size="md" variant="solid" action="custom" bg={COLOR_ACCENT} rounded="$md">
                            <BadgeText color={COLOR_BASE} fontWeight="$bold">${item.price} M.N.</BadgeText>
                        </Badge>
                    )}
                    {item.price === 'A tratar' && (
                        <Badge size="md" variant="outline" action="secondary" rounded="$md">
                            <BadgeText>A tratar</BadgeText>
                        </Badge>
                    )}
                    {item.contactInfo && (
                        <Button variant="link" size="sm" onPress={handleContact}>
                            <ButtonIcon as={Phone} size="sm" mr="$1" />
                            <ButtonText>Contactar</ButtonText>
                        </Button>
                    )}
                </HStack>
            </Box>

            <Actionsheet isOpen={isActionsOpen} onClose={() => setIsActionsOpen(false)}>
                <ActionsheetBackdrop />
                <ActionsheetContent bg="$white">
                    <ActionsheetItem onPress={() => { setIsActionsOpen(false); onEdit(); }}>
                        <Icon as={Edit} mr="$3" size="md" color="$coolGray800" />
                        <ActionsheetItemText>Editar Publicación</ActionsheetItemText>
                    </ActionsheetItem>
                    <ActionsheetItem onPress={() => { setIsActionsOpen(false); onDelete(); }}>
                        <Icon as={Trash2} mr="$3" color="$red600" />
                        <ActionsheetItemText color="$red600">Eliminar Publicación</ActionsheetItemText>
                    </ActionsheetItem>
                    <ActionsheetItem onPress={() => setIsActionsOpen(false)}>
                        <Icon as={X} mr="$3" color="$coolGray500" />
                        <ActionsheetItemText color="$coolGray500">Cancelar</ActionsheetItemText>
                    </ActionsheetItem>
                </ActionsheetContent>
            </Actionsheet>
        </>
    );
});

export default function AvisoOportunoScreen() {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('comunidad');
    const router = useRouter();
    const { user, userData } = useAuth(); // Usar el hook reactivo

    const fetchPosts = async () => {
        setLoading(true);
        try {
            if (filter === 'mis_avisos' && !user) {
                setPosts([]);
                setLoading(false);
                return;
            }

            let q;
            if (filter === 'mis_avisos') {
                q = query(
                    collection(db, 'marketplace'),
                    where('userId', '==', user.uid),
                    orderBy('createdAt', 'desc')
                );
            } else {
                q = query(collection(db, 'marketplace'), orderBy('createdAt', 'desc'),  where('fraccionamientoId', '==', userData.fraccionamientoId));
            }
            const querySnapshot = await getDocs(q);
            setPosts(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (error) {
            console.error("Error al obtener avisos: ", error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(useCallback(() => { fetchPosts(); }, [filter, user]));

    const handleEdit = (item) => {
        router.push({
            pathname: '/colono/crearAviso',
            params: { editPostId: item.id }
        });
    };

    const handleDelete = (item) => {
        Alert.alert(
            "Eliminar Publicación",
            "¿Estás seguro de que quieres eliminar este aviso?",
            [
                { text: "Cancelar", style: "cancel" },
                {
                    text: "Sí, Eliminar",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteDoc(doc(db, 'marketplace', item.id));
                            if (item.imageUrls && item.imageUrls.length > 0) {
                                for (const url of item.imageUrls) {
                                    const imageRef = ref(storage, url);
                                    await deleteObject(imageRef);
                                }
                            }
                            Alert.alert("Éxito", "Tu aviso ha sido eliminado.");
                            fetchPosts();
                        } catch (error) {
                            console.error("Error al eliminar:", error);
                            Alert.alert("Error", "No se pudo eliminar el aviso.");
                        }
                    }
                }
            ]
        );
    };

    // --- FUNCIÓN DE RENDERIZADO MEMOIZADA ---
    const renderAvisoItem = useCallback(({ item }) => (
        <AvisoItem
            item={item}
            isOwner={!!user && item.userId === user.uid}
            onEdit={() => handleEdit(item)}
            onDelete={() => handleDelete(item)}
        />
    ), [user]); // Depende del 'user' para re-evaluar 'isOwner'

    // --- FUNCIÓN DE RENDERIZADO PARA SKELETON ---
    const renderSkeleton = () => <AvisoSkeleton />;

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <Box px="$6" pt="$6" pb="$4">
                <Heading size="3xl" color={COLOR_BASE}>Aviso Oportuno</Heading>
                <Text color="$coolGray500">El espacio de la comunidad.</Text>
            </Box>

            <Box px="$4" py="$2">
                <ButtonGroup isAttached w="$full" shadow="1">
                    <Button
                        flex={1}
                        variant={filter === 'comunidad' ? 'solid' : 'outline'}
                        bg={filter === 'comunidad' ? COLOR_BASE : '$white'}
                        onPress={() => setFilter('comunidad')}
                        borderColor="$coolGray200"
                    >
                        <ButtonText color={filter === 'comunidad' ? COLOR_ACCENT : COLOR_BASE}>Comunidad</ButtonText>
                    </Button>
                    <Button
                        flex={1}
                        variant={filter === 'mis_avisos' ? 'solid' : 'outline'}
                        bg={filter === 'mis_avisos' ? COLOR_BASE : '$white'}
                        onPress={() => setFilter('mis_avisos')}
                        borderColor="$coolGray200"
                    >
                        <ButtonText color={filter === 'mis_avisos' ? COLOR_ACCENT : COLOR_BASE}>Mis Avisos</ButtonText>
                    </Button>
                </ButtonGroup>
            </Box>

            <FlatList
                data={loading ? [1, 2, 3] : posts}
                // --- ESTA ES LA CORRECCIÓN DEFINITIVA ---
                renderItem={loading ? renderSkeleton : renderAvisoItem}
                keyExtractor={(item, index) => loading ? `skeleton-${index}` : item.id}
                ListEmptyComponent={
                    !loading && (
                        <Box bg="$white" rounded="$2xl" p="$8" m="$4" alignItems="center">
                            <Icon as={Newspaper} size="xl" color="$coolGray300" />
                            <Heading size="md" mt="$4">No hay avisos</Heading>
                            <Text textAlign="center" mt="$2" color="$coolGray500">
                                {filter === 'mis_avisos' ? 'Aún no has publicado nada.' : 'Aún no hay avisos en la comunidad.'}
                            </Text>
                        </Box>
                    )
                }
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
                showsVerticalScrollIndicator={false}
            />

            <Link href="/colono/crearAviso" asChild>
                <Pressable
                    position="absolute"
                    bottom="$8"
                    right="$6"
                    bg={COLOR_BASE}
                    rounded="$full"
                    p="$4"
                    shadow="3"
                >
                    <Icon as={Plus} color={COLOR_ACCENT} size="xl" />
                </Pressable>
            </Link>
        </SafeAreaView>
    );
}