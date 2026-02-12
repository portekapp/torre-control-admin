import { auth, db } from '@/app/utils/firebaseClient';
import { useFocusEffect } from 'expo-router';
import { collection, deleteDoc, doc, getDocs, orderBy, query, where } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, SafeAreaView } from 'react-native';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Badge,
    BadgeIcon,
    BadgeText,
    Box,
    Button,
    ButtonIcon,
    ButtonText,
    Divider,
    Heading,
    HStack,
    Icon,
    Spinner,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { Building, Calendar, Check, Clock, Hourglass, X } from 'lucide-react-native';

moment.locale('es');

// --- CONSTANTES DE COLOR ---
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";
const COLOR_TEXT_ACCENT = "#05261A"; // Texto oscuro sobre acento claro
const COLOR_TEXT_MUTED = "#6E6E73";

// --- FUNCIÓN AUXILIAR PARA OBTENER EL BADGE DE ESTADO ---
const getStatusBadge = (isPast) => {
    if (isPast) {
        return {
            text: 'Finalizada',
            icon: Check,
            bg: '$coolGray100',
            color: '$coolGray600',
            iconColor: '$coolGray500'
        };
    }
    return {
        text: 'Próxima',
        icon: Hourglass,
        bg: COLOR_ACCENT,
        color: COLOR_TEXT_ACCENT,
        iconColor: COLOR_TEXT_ACCENT
    };
};

// --- COMPONENTE DE TARJETA DE RESERVACIÓN ---
const ReservationItem = ({ item, onCancel }) => {
    const isPast = moment(item.endTime?.toDate()).isBefore(moment());
    const status = getStatusBadge(isPast);

    return (
        <Box bg="$white" rounded="$2xl" p="$5" mb="$4" shadow="1" borderWidth="$1" borderColor="$coolGray100">
            <VStack space="md">
                <HStack space="md" alignItems="center">
                    <Icon as={Calendar} size="xl" color={COLOR_BASE} />
                    <VStack flex={1}>
                        <Heading size="md" color={COLOR_BASE}>{item.amenityName}</Heading>
                        <Text size="sm" color={COLOR_TEXT_MUTED}>
                            {moment(item.startTime?.toDate()).format('dddd, D [de] MMMM')}
                        </Text>
                    </VStack>
                </HStack>
                <Divider />
                <HStack justifyContent="space-between" alignItems="center">
                    <HStack alignItems="center" space="sm">
                        <Icon as={Clock} size="sm" color={COLOR_TEXT_MUTED} />
                        <Text color={COLOR_TEXT_MUTED}>
                            {moment(item.startTime?.toDate()).format('LT')} - {moment(item.endTime?.toDate()).format('LT')}
                        </Text>
                    </HStack>
                    <Badge size="md" variant="solid" bg={status.bg} rounded="$full">
                        <BadgeIcon as={status.icon} mr="$1" color={status.color} />
                        <BadgeText color={status.color} fontWeight="$bold">{status.text}</BadgeText>
                    </Badge>
                </HStack>

                {/* --- BOTÓN DE CANCELAR (CONDICIONAL) --- */}
                {!isPast && (
                    <Box pt="$4" borderTopWidth="$1" borderColor="$coolGray100" mt="$2">
                        <Button
                            variant="outline"
                            action="negative"
                            onPress={() => onCancel(item.id)}
                            rounded="$lg"
                        >
                            <ButtonIcon as={X} mr="$2" />
                            <ButtonText>Cancelar Reservación</ButtonText>
                        </Button>
                    </Box>
                )}
            </VStack>
        </Box>
    );
};

export default function MisReservasScreen() {
    const [reservations, setReservations] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchReservations = async () => {
        setLoading(true);
        try {
            if (!auth.currentUser) return; // Protección
            const q = query(
                collection(db, 'reservations'),
                where('userId', '==', auth.currentUser.uid),
                orderBy('startTime', 'desc')
            );
            const querySnapshot = await getDocs(q);
            setReservations(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (error) {
            console.error("Error al obtener reservaciones:", error);
            Alert.alert("Error", "No se pudieron cargar tus reservaciones.");
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(useCallback(() => { fetchReservations(); }, []));

    // --- NUEVA FUNCIÓN PARA CANCELAR ---
    const handleCancelReservation = (reservationId) => {
        Alert.alert(
            "Cancelar Reservación",
            "¿Estás seguro de que quieres cancelar esta reservación?",
            [
                { text: "No", style: "cancel" },
                {
                    text: "Sí, Cancelar",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteDoc(doc(db, 'reservations', reservationId));
                            Alert.alert("Éxito", "La reservación ha sido cancelada.");
                            fetchReservations(); // Refrescar la lista
                        } catch (error) {
                            console.error("Error al cancelar:", error);
                            Alert.alert("Error", "No se pudo cancelar la reservación.");
                        }
                    }
                }
            ]
        );
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            {loading ? (
                <Box flex={1} justifyContent="center" alignItems="center">
                    <Spinner size="large" color={COLOR_BASE} />
                </Box>
            ) : (
                <FlatList
                    data={reservations}
                    renderItem={({ item }) => (
                        <ReservationItem item={item} onCancel={handleCancelReservation} />
                    )}
                    keyExtractor={item => item.id}
                    ListHeaderComponent={
                        <Box px="$6" pt="$6" pb="$2">
                            <Heading size="3xl" color={COLOR_BASE}>Mis Reservas</Heading>
                            <Text color={COLOR_TEXT_MUTED}>Tu historial de amenidades reservadas.</Text>
                        </Box>
                    }
                    ListEmptyComponent={
                        <Box bg="$white" rounded="$2xl" p="$8" m="$4" mt="$6" alignItems="center">
                            <Icon as={Building} size="xl" color="$coolGray300" />
                            <Heading size="md" mt="$4">Sin Reservaciones</Heading>
                            <Text textAlign="center" mt="$2" color={COLOR_TEXT_MUTED}>
                                Aún no has reservado ninguna amenidad.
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