import { useAuth } from '@/app/context/AuthContext';
import { db, functions } from '@/app/utils/firebaseClient'; // Importar v9
import { useFocusEffect } from 'expo-router';
import { collection, onSnapshot, query, where } from 'firebase/firestore'; // Importar v9
import { httpsCallable } from 'firebase/functions'; // Importar v9
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, SafeAreaView } from 'react-native';

import {
    Box,
    Button,
    ButtonIcon, ButtonSpinner,
    ButtonText,
    Divider,
    Heading,
    HStack,
    Icon,
    Spinner,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { Building, Check, Package, X } from 'lucide-react-native';

moment.locale('es');
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";

const RepartoItem = ({ item, onAction }) => {
    const [loading, setLoading] = useState(false);

    const handlePress = async (action) => {
        setLoading(true);
        try {
            if (action === 'accept') {
                const acceptDelivery = httpsCallable(functions, 'acceptDelivery');
                await acceptDelivery({ requestId: item.id });
                Alert.alert("Éxito", "Has aceptado la entrega.");
            } else {
                // Aquí iría la lógica de rechazar si la implementas
            }
            onAction();
        } catch (error) {
            console.error("Error al aceptar:", error);
            Alert.alert("Error", error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Box bg="$white" rounded="$2xl" p="$5" mb="$4" shadow="1" borderWidth="$1" borderColor="$coolGray100">
            <VStack space="md">
                <HStack space="md" alignItems="center">
                    <Icon as={Building} size="xl" color={COLOR_BASE} />
                    <VStack flex={1}>
                        <Heading size="md" color={COLOR_BASE}>{item.repartidorCompany}</Heading>
                        <Text size="sm" color="$coolGray500">{item.repartidorName}</Text>
                    </VStack>
                    <Text size="xs" color="$coolGray400">{moment(item.createdAt.toDate()).fromNow()}</Text>
                </HStack>
                <Divider />
                <Text color="$coolGray600">Un repartidor de <Text fontWeight="$bold">{item.repartidorCompany}</Text> quiere acceder para hacerte una entrega.</Text>

                <HStack space="md" mt="$4">
                    <Button flex={1} variant="outline" action="negative" rounded="$lg">
                        <ButtonIcon as={X} mr="$2" />
                        <ButtonText>Rechazar</ButtonText>
                    </Button>
                    <Button flex={1} bg={COLOR_BASE} rounded="$lg" onPress={() => handlePress('accept')} isDisabled={loading}>
                        {loading && <ButtonSpinner color={COLOR_ACCENT} />}
                        <ButtonIcon as={Check} mr="$2" color={COLOR_ACCENT} />
                        <ButtonText color={COLOR_ACCENT}>Aceptar</ButtonText>
                    </Button>
                </HStack>
            </VStack>
        </Box>
    );
};

export default function SolicitudesRepartoScreen() {
    const { user } = useAuth();
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchRequests = useCallback(() => {
        if (!user) return;

        setLoading(true);
        const q = query(
            collection(db, 'multiDeliveryRequests'),
            where('pendingColonoIds', 'array-contains', user.uid)
        );

        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const requestsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setRequests(requestsData);
            setLoading(false);
        }, (error) => {
            console.error("Error fetching requests:", error);
            Alert.alert("Error", "No se pudieron cargar las solicitudes.");
            setLoading(false);
        });

        return unsubscribe;
    }, [user]);

    useFocusEffect(useCallback(() => {
        const unsubscribe = fetchRequests();
        return () => unsubscribe && unsubscribe();
    }, [fetchRequests]));

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <Box p="$6">
                <Heading size="3xl" color={COLOR_BASE}>Entregas</Heading>
                <Text color="$coolGray500">Solicitudes de acceso de paquetería y servicios.</Text>
            </Box>

            {loading && requests.length === 0 ? (
                <Box flex={1} justifyContent="center" alignItems="center"><Spinner size="large" color={COLOR_BASE} /></Box>
            ) : (
                <FlatList
                    data={requests}
                    renderItem={({ item }) => <RepartoItem item={item} onAction={fetchRequests} />}
                    keyExtractor={item => item.id}
                    ListEmptyComponent={
                        <Box bg="$white" rounded="$2xl" p="$8" m="$4" alignItems="center">
                            <Icon as={Package} size="xl" color="$coolGray300" />
                            <Heading size="md" mt="$4">Sin Solicitudes de Entrega</Heading>
                            <Text textAlign="center" mt="$2" color="$coolGray500">
                                No tienes entregas pendientes de aprobación.
                            </Text>
                        </Box>
                    }
                    contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
                />
            )}
        </SafeAreaView>
    );
}