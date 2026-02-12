import { auth, db } from '@/app/utils/firebaseClient';
import * as Linking from 'expo-linking';
import { useFocusEffect } from 'expo-router';
import { addDoc, collection, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import { useAuth } from '@/app/context/AuthContext';
import { getFraccionamientoNameById } from '@/app/utils/fraccionamientoUtils';
import { FontAwesome } from '@expo/vector-icons';
import {
    Actionsheet, ActionsheetBackdrop, ActionsheetContent,
    ActionsheetDragIndicator,
    ActionsheetDragIndicatorWrapper,
    Box,
    Button,
    ButtonSpinner,
    ButtonText,
    Heading,
    HStack,
    Icon,
    Pressable,
    Spinner,
    Switch,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { Car, Home, Infinity as InfinityIcon, Key, Share2, Trash2, Users } from 'lucide-react-native';

// --- COLORES ---
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";

// --- COMPONENTE DE TARJETA DE CÓDIGO PERMANENTE ---
const PermanentCodeItem = ({ item, onPress, onShare }) => (
    <Pressable onPress={onPress}>
        <Box
            bg={COLOR_BASE}
            rounded="$xl"
            p="$4"
            mr="$4"
            w={160}
            shadow="2"
            borderWidth="$1"
            borderColor="$coolGray700"
        >
            <HStack justifyContent="space-between" alignItems="start" mb="$2">
                <Icon as={InfinityIcon} color={COLOR_ACCENT} size="sm" />
                <Pressable onPress={() => onShare(item.code, { address: item.propertyAddress })}>
                    <Icon as={Share2} color="$white" size="sm" />
                </Pressable>
            </HStack>

            <Heading size="xl" color="$white" textAlign="center" my="$1" letterSpacing="$lg">
                {item.code}
            </Heading>

            <Text size="xs" color="$coolGray300" textAlign="center" numberOfLines={1} mt="$1">
                {item.propertyAddress}
            </Text>

            <Box bg="rgba(224, 242, 82, 0.2)" rounded="$full" px="$2" py="$1" mt="$3" alignSelf="center">
                <Text size="2xs" color={COLOR_ACCENT} fontWeight="bold">PERMANENTE</Text>
            </Box>
        </Box>
    </Pressable>
);

// --- COMPONENTE DE TARJETA DE PROPIEDAD ---
const PropertyItem = ({ item, onGenerate, isLoading, fName }) => (
    <Box bg="$white" rounded="$2xl" shadow="1" mb="$4" overflow="hidden">
        <Box p="$5">
            <HStack alignItems="center" space="md" mb="$4">
                <Icon as={Home} size="xl" color={COLOR_ACCENT} />
                <VStack flex={1}>
                    <Heading size="md">{item.address}</Heading>
                    <Text size="sm" color="$coolGray500">
                        {item.type || 'Propiedad'} en{" "}
                        <Text fontWeight="$bold" ml={"$1"}>
                             {fName}
                        </Text>
                    </Text>
                </VStack>
            </HStack>

            <HStack space="lg">
                <HStack space="sm" alignItems="center">
                    <Icon as={Users} size="sm" color="$coolGray400" />
                    <Text size="sm" color="$coolGray600">
                        {item.owners?.length || 0} Propietario(s)
                    </Text>
                </HStack>
                <HStack space="sm" alignItems="center">
                    <Icon as={Car} size="sm" color="$coolGray400" />
                    <Text size="sm" color="$coolGray600">
                        {item.vehicles?.length || 0} Vehículo(s)
                    </Text>
                </HStack>
            </HStack>
        </Box>
        <Pressable
            bg={COLOR_BASE}
            onPress={onGenerate}
            disabled={isLoading}
            p="$4"
            sx={{ ":active": { bg: "$coolGray800" } }}
        >
            <HStack alignItems="center" justifyContent="center" space="md">
                {isLoading ? (
                    <ButtonSpinner color={COLOR_ACCENT} />
                ) : (
                    <Icon as={Key} size="md" color={COLOR_ACCENT} />
                )}
                <Text color={COLOR_ACCENT} fontWeight="$bold" fontSize="$md">
                    {isLoading ? "Generando..." : "Generar Código de Acceso"}
                </Text>
            </HStack>
        </Pressable>
    </Box>
);

// --- MODAL DE CÓDIGO (UNIFICADO) ---
const CodeModal = ({ visible, code, property, onClose, onShare, isPermanent, onTogglePermanent, isExisting, onDelete }) => (
    <Actionsheet isOpen={visible} onClose={onClose} zIndex={999}>
        <ActionsheetBackdrop />
        <ActionsheetContent zIndex={999} bg="$white">
            <ActionsheetDragIndicatorWrapper>
                <ActionsheetDragIndicator />
            </ActionsheetDragIndicatorWrapper>

            <Box w="$full" p="$6" pt="$2" alignItems="center">
                <Heading size="xl">Código de Acceso</Heading>
                <Text size="md" color="$coolGray500" textAlign="center" mt="$2">
                    Para la propiedad: <Text fontWeight="$bold">{property?.address || property?.propertyAddress}</Text>
                </Text>

                <Box bg={COLOR_ACCENT} p="$6" rounded="$2xl" my="$6" w="$full" alignItems="center">
                    <Text fontSize={48} fontWeight="$bold" color={COLOR_BASE} letterSpacing="$xl">
                        {code}
                    </Text>
                    {isPermanent && (
                        <HStack space="xs" alignItems="center" mt="$2" bg="rgba(5, 38, 26, 0.1)" px="$2" py="$1" rounded="$md">
                            <Icon as={InfinityIcon} size="xs" color={COLOR_BASE} />
                            <Text size="xs" fontWeight="bold" color={COLOR_BASE}>PERMANENTE</Text>
                        </HStack>
                    )}
                </Box>

                {/* --- SWITCH DE EXPIRACIÓN (SOLO SI ES NUEVO O PARA EDITAR) --- */}
                <HStack
                    w="$full"
                    justifyContent="space-between"
                    alignItems="center"
                    bg="$coolGray50"
                    p="$4"
                    rounded="$lg"
                    mb="$6"
                    borderWidth="$1"
                    borderColor="$coolGray200"
                >
                    <VStack flex={1} mr="$4">
                        <Text fontWeight="bold" color={COLOR_BASE}>Sin Expiración</Text>
                        <Text size="xs" color="$coolGray500">El código no caducará y podrá usarse indefinidamente.</Text>
                    </VStack>
                    <Switch
                        value={isPermanent}
                        onValueChange={onTogglePermanent}
                        trackColor={{ false: "#E0E0E0", true: COLOR_BASE }}
                        thumbColor={isPermanent ? COLOR_ACCENT : "#f4f3f4"}
                    />
                </HStack>

                <VStack space="md" w="$full">
                    <Button
                        size="lg"
                        bg={COLOR_BASE}
                        rounded="$lg"
                        onPress={() => onShare(code, property)}
                    >
                        <FontAwesome name="whatsapp" size={24} color="white" style={{ marginRight: 10 }} />
                        <ButtonText color={COLOR_ACCENT}> Compartir por WhatsApp</ButtonText>
                    </Button>

                    {/* --- BOTÓN DE ELIMINAR (SOLO SI YA EXISTE) --- */}
                    {isExisting && (
                        <Button
                            size="lg"
                            variant="outline"
                            action="negative"
                            onPress={() => onDelete(currentCodeId)} // Asegúrate de tener el ID correcto
                            rounded="$lg"
                            borderColor="$red500"
                            mt="$2"
                        >
                            <Icon as={Trash2} color="$red500" mr="$2" />
                            <ButtonText color="$red500">Eliminar Código Permanente</ButtonText>
                        </Button>
                    )}

                    <Button
                        size="lg"
                        variant="link"
                        action="secondary"
                        onPress={onClose}
                    >
                        <ButtonText>Cerrar</ButtonText>
                    </Button>
                </VStack>
            </Box>
        </ActionsheetContent>
    </Actionsheet>
);

export default function MisPropiedadesScreen() {
    const [properties, setProperties] = useState([]);
    const [permanentCodes, setPermanentCodes] = useState([]); // Estado para códigos permanentes
    const [loading, setLoading] = useState(true);
    const { userData } = useAuth();

    // Estados para el modal
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [generatedCode, setGeneratedCode] = useState('');
    const [currentCodeId, setCurrentCodeId] = useState(null);
    const [isPermanent, setIsPermanent] = useState(false);
    const [selectedProperty, setSelectedProperty] = useState(null);
    const [isExistingCode, setIsExistingCode] = useState(false); // Nuevo estado para saber si es edición
    const [fraccionamientoName, setFraccionamientoName] = useState("")

    const [loadingCode, setLoadingCode] = useState({});

    // --- 1. CARGAR PROPIEDADES ---
    const fetchProperties = async () => {
        setLoading(true);
        try {
            if (!auth.currentUser) return;
            const userRef = doc(db, 'users', auth.currentUser.uid);
            const nombreF = await getFraccionamientoNameById(userData?.fraccionamientoId);
            setFraccionamientoName(nombreF)
            const userSnap = await getDoc(userRef);

            if (!userSnap.exists()) return;

            const userPropertyIds = userSnap.data().propertyIds || [];

            if (userPropertyIds.length === 0) {
                setProperties([]);
                return;
            }

            const q = query(
                collection(db, 'properties'),
                where('__name__', 'in', userPropertyIds)
            );

            const querySnapshot = await getDocs(q);
            setProperties(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (error) {
            console.error("Error al obtener propiedades:", error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(useCallback(() => { fetchProperties(); }, []));

    // --- 2. CARGAR CÓDIGOS PERMANENTES (EN TIEMPO REAL) ---
    useEffect(() => {
        if (!auth.currentUser) return;

        const q = query(
            collection(db, 'propertyAccessCodes'),
            where('colonoId', '==', auth.currentUser.uid),
            where('status', '==', 'active'),
            where('isPermanent', '==', true)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const codes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setPermanentCodes(codes);
        });

        return () => unsubscribe();
    }, []);


    // --- GENERAR NUEVO CÓDIGO ---
    const generateAccessCode = async (property) => {
        setLoadingCode(prev => ({ ...prev, [property.id]: true }));
        const code = Math.floor(100000 + Math.random() * 900000).toString();

        setIsPermanent(false);
        setIsExistingCode(false); // Es nuevo

        try {
            const docRef = await addDoc(collection(db, 'propertyAccessCodes'), {
                code: code,
                colonoId: auth.currentUser.uid,
                colonoName: auth.currentUser.displayName || auth.currentUser.email,
                propertyId: property.id,
                propertyAddress: property.address,
                status: 'active',
                isPermanent: false,
                createdAt: serverTimestamp(),
            });

            setGeneratedCode(code);
            setCurrentCodeId(docRef.id);
            setSelectedProperty(property);
            setIsModalVisible(true);
        } catch (error) {
            Alert.alert("Error", "No se pudo generar el código.");
        } finally {
            setLoadingCode(prev => ({ ...prev, [property.id]: false }));
        }
    };

    // --- ABRIR CÓDIGO PERMANENTE EXISTENTE ---
    const handleOpenPermanentCode = (item) => {
        setGeneratedCode(item.code);
        setCurrentCodeId(item.id);
        setSelectedProperty({ address: item.propertyAddress }); // Objeto mínimo para visualización
        setIsPermanent(true);
        setIsExistingCode(true); // Es existente
        setIsModalVisible(true);
    };

    // --- ELIMINAR CÓDIGO PERMANENTE ---
    const handleDeletePermanent = async () => {
        Alert.alert(
            "Eliminar Código Permanente",
            "¿Estás seguro? Este código dejará de funcionar inmediatamente.",
            [
                { text: "Cancelar", style: "cancel" },
                {
                    text: "Eliminar",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await updateDoc(doc(db, 'propertyAccessCodes', currentCodeId), {
                                status: 'inactive'
                            });
                            setIsModalVisible(false);
                        } catch (error) {
                            Alert.alert("Error", "No se pudo eliminar el código.");
                        }
                    }
                }
            ]
        );
    };

    const handleTogglePermanent = async (value) => {
        setIsPermanent(value);
        if (currentCodeId) {
            try {
                await updateDoc(doc(db, 'propertyAccessCodes', currentCodeId), {
                    isPermanent: value
                });
            } catch (error) {
                setIsPermanent(!value);
            }
        }
    };

    const shareOnWhatsApp = (code, property) => {
        const webLink = `http://torre-control-admin.vercel.app/visita?code=${code}`;
        const message = `
¡Hola! Para registrar tu visita a mi domicilio en *${property?.address || property?.propertyAddress}*, por favor completa tu registro.

Accede a la siguiente liga para continuar:
${webLink}
        `;
        const url = `whatsapp://send?text=${encodeURIComponent(message)}`;
        Linking.openURL(url).catch(() => Alert.alert("Error", "Asegúrate de tener WhatsApp instalado."));
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>

            {/* --- LISTA DE CÓDIGOS PERMANENTES (HORIZONTAL) --- */}
            {permanentCodes.length > 0 && (
                <Box pt="$6" pb="$2">
                    <Heading size="sm" color="$coolGray500" px="$6" mb="$2" textTransform="uppercase">Códigos Permanentes</Heading>
                    <FlatList
                        data={permanentCodes}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: 24 }}
                        keyExtractor={item => item.id}
                        renderItem={({ item }) => (
                            <PermanentCodeItem
                                item={item}
                                onPress={() => handleOpenPermanentCode(item)}
                                onShare={shareOnWhatsApp}
                            />
                        )}
                    />
                </Box>
            )}

            <Box p="$6" pb="$2">
                <Heading size="3xl" color={COLOR_BASE}>Mis Propiedades</Heading>
                <Text color="$coolGray500">Genera códigos de acceso para tus visitas.</Text>
            </Box>

            {loading ? (
                <Box flex={1} justifyContent="center" alignItems="center"><Spinner size="large" /></Box>
            ) : (
                <FlatList
                    data={properties}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => (
                        <PropertyItem
                            fName={fraccionamientoName}
                            item={item}
                            onGenerate={() => generateAccessCode(item)}
                            isLoading={loadingCode[item.id]}
                        />
                    )}
                    contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
                    ListEmptyComponent={
                        <Box bg="$white" rounded="$2xl" p="$8" m="$4" alignItems="center">
                            <Icon as={Home} size="xl" color="$coolGray300" />
                            <Heading size="md" mt="$4">No tienes propiedades</Heading>
                            <Text textAlign="center" mt="$2" color="$coolGray500">
                                Aún no tienes propiedades asignadas a tu perfil.
                            </Text>
                        </Box>
                    }
                />
            )}

            <CodeModal
                visible={isModalVisible}
                code={generatedCode}
                property={selectedProperty}
                onClose={() => setIsModalVisible(false)}
                onShare={shareOnWhatsApp}
                isPermanent={isPermanent}
                onTogglePermanent={handleTogglePermanent}
                isExisting={isExistingCode}
                onDelete={handleDeletePermanent}
            />
        </SafeAreaView>
    );
}