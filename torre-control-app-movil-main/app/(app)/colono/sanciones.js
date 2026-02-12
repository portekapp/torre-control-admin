import { auth, db } from '@/app/utils/firebaseClient';
import { useFocusEffect } from 'expo-router';
import { collection, doc, getDoc, getDocs, orderBy, query, where } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList } from 'react-native';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Badge,
    BadgeIcon,
    BadgeText,
    Box,
    Divider,
    Heading,
    HStack,
    Icon,
    Spinner,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { Book, CheckCircle, DollarSign, FileWarning, Gavel, Hourglass, MessageSquareWarning, Receipt, ShieldAlert, ShieldCheck, Timer, UserX } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

moment.locale('es');

// --- FUNCIÓN AUXILIAR PARA OBTENER ÍCONO Y TEXTO DEL TIPO DE SANCIÓN ---
const getSanctionTypeDetails = (type) => {
    switch (type) {
        case 'delinquency': return { icon: ShieldAlert, text: 'Adeudo de Cuota' };
        case 'rule_violation': return { icon: Gavel, text: 'Infracción de Reglas' };
        case 'damage': return { icon: FileWarning, text: 'Daño a Áreas Comunes' };
        default: return { icon: Receipt, text: 'Otro' };
    }
};

// --- FUNCIÓN AUXILIAR PARA OBTENER EL BADGE DE ESTADO ---
const getStatusBadge = (status) => {
    switch (status) {
        case 'pending': return { text: 'Pendiente', action: 'error', icon: Hourglass };
        case 'paid': return { text: 'Pagado', action: 'success', icon: CheckCircle };
        case 'resolved': return { text: 'Resuelto', action: 'muted', icon: ShieldCheck };
        default: return { text: status, action: 'info', icon: null };
    }
};

// --- COMPONENTE DE TARJETA DE SANCIÓN ---
const SanctionItem = ({ item }) => {
    const typeDetails = getSanctionTypeDetails(item.type);
    const statusDetails = getStatusBadge(item.status);

    return (
        <Box bg="$white" rounded="$2xl" p="$5" mb="$4" shadow="1">
            <VStack space="md">
                {item.restrictAccess && (
                    <HStack bg="$red100" p="$3" rounded="$lg" alignItems="center" space="md">
                        <Icon as={UserX} color="$red600" />
                        <Text color="$red700" fontWeight="$bold" size="sm" flex={1}>Tu acceso a la app puede estar restringido debido a esta incidencia.</Text>
                    </HStack>
                )}

                <HStack space="md" alignItems="center">
                    <Icon as={typeDetails.icon} size="xl" color="$coolGray800" />
                    <VStack flex={1}>
                        <Heading size="md">{item.reason}</Heading>
                        <Text size="sm" color="$coolGray500">{item.propertyAddress}</Text>
                    </VStack>
                </HStack>

                {item.message && (
                    <Text size="sm" color="$coolGray600" bg="$coolGray100" p="$3" rounded="$lg">
                        {item.message}
                    </Text>
                )}

                <Divider my="$2" />

                <Heading size="xs" color="$coolGray400">CONSECUENCIAS</Heading>

                {item.amount > 0 ? (
                    <HStack justifyContent="space-between" alignItems="center">
                        <HStack alignItems="center" space="sm"><Icon as={DollarSign} size="sm" color="$coolGray500" /><Text color="$coolGray600">Multa Económica:</Text></HStack>
                        <Text fontSize="$md" fontWeight="$bold" color="$error600">${item.amount.toFixed(2)}</Text>
                    </HStack>
                ) : (
                    <HStack justifyContent="space-between" alignItems="center">
                        <HStack alignItems="center" space="sm"><Icon as={DollarSign} size="sm" color="$coolGray400" /><Text color="$coolGray600">Multa Económica:</Text></HStack>
                        <Text color="$coolGray500" fontStyle="italic">Sin multa</Text>
                    </HStack>
                )}

                {item.verbalConsequence && (
                    <>
                        <HStack justifyContent="space-between" alignItems="flex-start" mt="$2">
                            <HStack alignItems="center" space="sm"><Icon as={MessageSquareWarning} size="sm" color="$coolGray500" /><Text color="$coolGray600">Verbal:</Text></HStack>
                            <Text flex={1} textAlign="right" fontStyle="italic">{item.verbalConsequence}</Text>
                        </HStack>
                        {item.verbalConsequenceDuration > 0 && (
                            <HStack justifyContent="space-between" alignItems="center" mt="$1">
                                <HStack alignItems="center" space="sm"><Icon as={Timer} size="sm" color="$coolGray500" /><Text color="$coolGray600">Duración:</Text></HStack>
                                <Text fontWeight="$medium">{item.verbalConsequenceDuration} día(s)</Text>
                            </HStack>
                        )}
                    </>
                )}

                {item.regulationReference && (
                    <HStack justifyContent="space-between" alignItems="center" mt="$2">
                        <HStack alignItems="center" space="sm"><Icon as={Book} size="sm" color="$coolGray500" /><Text color="$coolGray600">Reglamento:</Text></HStack>
                        <Text fontWeight="$medium">{item.regulationReference}</Text>
                    </HStack>
                )}

                <Divider my="$2" />

                <HStack justifyContent="space-between" alignItems="center">
                    <VStack>
                        <Text size="xs" color="$coolGray400">Fecha de Falta</Text>
                        <Text fontWeight="$medium">{moment(item.sanctionDate?.toDate()).format('D MMM YYYY')}</Text>
                    </VStack>
                    <Badge size="md" variant="solid" action={statusDetails.action} rounded="$full">
                        <BadgeIcon as={statusDetails.icon} mr="$1" />
                        <BadgeText>{statusDetails.text}</BadgeText>
                    </Badge>
                </HStack>
            </VStack>
        </Box>
    );
};

export default function SancionesScreen() {
    const [sanctions, setSanctions] = useState([]);
    const [totalDue, setTotalDue] = useState(0);
    const [loading, setLoading] = useState(true);

    const fetchSanctions = async () => {
        setLoading(true);
        try {
            if (!auth.currentUser) {
                setSanctions([]);
                setTotalDue(0);
                return;
            };

            // 1. OBTENER LAS PROPIEDADES DEL COLONO ACTUAL
            const userRef = doc(db, 'users', auth.currentUser.uid);
            const userSnap = await getDoc(userRef);


            if (!userSnap.exists()) {
                throw new Error("El perfil de este usuario no fue encontrado.");
            }
            
            const userPropertyIds = userSnap.data().propertyIds || [];
            console.log(userSnap.data().email, userSnap.data().name, userSnap.id);
            console.log(auth.currentUser.uid);
            if (userPropertyIds.length === 0) {
                setSanctions([]);
                setTotalDue(0);
                return;
            }

            // 2. BUSCAR SANCIONES DONDE EL propertyId ESTÉ EN userPropertyIds
            const q = query(
                collection(db, 'sanctions'),
                where('propertyId', 'in', userPropertyIds),
                orderBy('createdAt', 'desc')
            );

            
            const querySnapshot = await getDocs(q);
            
            const sanctionsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            console.log("Sanciones encontradas:", sanctionsData.length);
            console.log("User property IDs:", userPropertyIds);
            console.log("Sanciones:", sanctionsData);

            setSanctions(sanctionsData);

            // Calcular el total de las sanciones PENDIENTES
            const pendingAmount = sanctionsData
                .filter(item => item.status === 'pending')
                .reduce((sum, item) => sum + (item.amount || 0), 0);
            setTotalDue(pendingAmount);

        } catch (error) {
            console.error("Error al obtener las sanciones: ", error);
            Alert.alert("Error", "No se pudieron cargar tus sanciones.");
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(useCallback(() => { fetchSanctions(); }, []));

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            {loading ? (
                <Box flex={1} justifyContent="center" alignItems="center">
                    <Spinner size="large" />
                </Box>
            ) : (
                <FlatList
                    data={sanctions}
                    renderItem={({ item }) => <SanctionItem item={item} />}
                    keyExtractor={item => item.id}
                    ListHeaderComponent={
                        <>
                            <Box px="$6" pt="$6" pb="$2">
                                <Heading size="3xl">Mis Sanciones</Heading>
                                <Text color="$coolGray500">Historial de adeudos e infracciones.</Text>
                            </Box>
                            <Box bg="$white" rounded="$2xl" p="$5" m="$4" mt="$4" shadow="2" alignItems="center">
                                <Text color="$coolGray500">Deuda Total Pendiente</Text>
                                <Heading size="2xl" color={totalDue > 0 ? '$error600' : '$black'}>
                                    ${totalDue.toFixed(2)}
                                </Heading>
                            </Box>
                        </>
                    }
                    ListEmptyComponent={
                        <Box bg="$white" rounded="$2xl" p="$8" m="$4" alignItems="center">
                            <Icon as={Receipt} size="xl" color="$coolGray300" />
                            <Heading size="md" mt="$4">¡Felicidades!</Heading>
                            <Text textAlign="center" mt="$2" color="$coolGray500">
                                No tienes sanciones ni adeudos pendientes.
                            </Text>
                        </Box>
                    }
                    contentContainerStyle={{ paddingBottom: 30 }}
                    showsVerticalScrollIndicator={false}
                />
            )}
        </SafeAreaView>
    );
}