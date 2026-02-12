import { useAuth } from '@/app/context/AuthContext';
import { auth, db } from '@/app/utils/firebaseClient';
import { useFocusEffect } from 'expo-router';
import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, where } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, ScrollView } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Actionsheet, ActionsheetBackdrop,
    ActionsheetContent,
    ActionsheetDragIndicator,
    ActionsheetDragIndicatorWrapper,
    Box,
    Button, ButtonText,
    Heading,
    HStack,
    Icon, Image, Pressable,
    Spinner,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { CalendarCheck, Calendar as CalendarIcon, Clock, Info, Users } from 'lucide-react-native';

moment.locale('es');

// --- COMPONENTE DE TARJETA DE AMENIDAD ---
const AmenityItem = ({ item, onSelect }) => (
    <Pressable onPress={() => onSelect(item)} mb="$4">
        <Box bg="$white" rounded="$2xl" shadow="2" overflow="hidden">
            <Image
                source={{ uri: item.imageUrl || `https://via.placeholder.com/400x200` }}
                alt={item.name}
                h={150}
                w={"$full"}
                resizeMode='cover'
                bg="$coolGray200"
            />
            <Box p="$4">
                <Heading size="lg">{item.name}</Heading>
                <HStack space="md" mt="$3" alignItems="center">
                    <HStack space="sm" alignItems="center">
                        <Icon as={Clock} size="sm" color="$coolGray400" />
                        <Text size="sm" color="$coolGray600">
                            {item.rules?.durationSlotMinutes || 60} min
                        </Text>
                    </HStack>
                    <HStack space="sm" alignItems="center">
                        <Icon as={Users} size="sm" color="$coolGray400" />
                        <Text size="sm" color="$coolGray600">
                            Máx {item.rules?.maxSlotsPerDay || 1} / día
                        </Text>
                    </HStack>
                </HStack>

                <Box mt="$3" bg="#05261A" py="$2" px="$4" rounded="$lg" alignItems="center">
                    <HStack space="sm" alignItems="center">
                        <Icon as={CalendarCheck} size="sm" color="#E0F252" />
                        <Text color="#E0F252" fontWeight="bold">Reservar</Text>
                    </HStack>
                </Box>
            </Box>
        </Box>
    </Pressable>
);

// --- MODAL PARA SELECCIONAR HORARIO ---
const TimeSlotModal = ({ visible, amenity, date, reservations, onClose, onBook }) => {
    if (!amenity || !date) return null;

    const timeSlots = useMemo(() => {
        const slots = [];
        const startHour = 7; // Hora de inicio (7:00 AM)
        const endHour = 23;  // Hora de fin (11:00 PM)
        const duration = amenity.rules?.durationSlotMinutes || 60;
        const maxSlotsPerDay = amenity.rules?.maxSlotsPerDay || 1;
        
        // Contar reservas del usuario actual para esta amenidad en este día
        const userBookingsCount = reservations.filter(r => 
            r.userId === auth.currentUser?.uid && 
            r.amenityId === amenity.id
        ).length;

        const canBookMore = userBookingsCount < maxSlotsPerDay;
        const now = moment();
        const selectedDay = moment(date);

        // Generar slots
        let current = moment(date).hour(startHour).minute(0).second(0);
        const endOfDay = moment(date).hour(endHour).minute(0).second(0);

        while (current.isBefore(endOfDay)) {
            const slotTime = current.clone();
            
            // Verificar si el slot está ocupado
            // Un slot está ocupado si hay alguna reserva que empiece exactamente a esa hora
            // (Simplificación: asumiendo grid rígido basado en duration)
            const isBooked = reservations.some(res => 
                moment(res.startTime.toDate()).isSame(slotTime)
            );

            // Verificar si es pasado
            const isPast = selectedDay.isSame(now, 'day') ? slotTime.isBefore(now) : selectedDay.isBefore(now, 'day');

            slots.push({ 
                time: slotTime, 
                isBooked, 
                isPast 
            });

            current.add(duration, 'minutes');
        }

        return { slots, canBookMore, userBookingsCount, maxSlotsPerDay };
    }, [amenity, date, reservations]);

    return (
        <Actionsheet isOpen={visible} onClose={onClose} zIndex={999}>
            <ActionsheetBackdrop />
            <ActionsheetContent zIndex={999} bg="$white">
                <ActionsheetDragIndicatorWrapper><ActionsheetDragIndicator /></ActionsheetDragIndicatorWrapper>
                <Box w="$full" p="$6" pb="$2">
                    <Heading size="xl" color="#05261A">{amenity.name}</Heading>
                    <Text size="md" color="$coolGray500">{moment(date).format('dddd, D [de] MMMM')}</Text>
                    
                    {!timeSlots.canBookMore && (
                         <Box bg="$red100" p="$2" rounded="$md" mt="$2">
                            <Text size="xs" color="$red800" textAlign="center">Has alcanzado tu límite de reservas diarias ({timeSlots.maxSlotsPerDay}).</Text>
                         </Box>
                    )}
                </Box>
                
                <ScrollView style={{ width: '100%', maxHeight: 350 }} contentContainerStyle={{ paddingBottom: 20 }}>
                    <VStack space="sm" px="$6">
                        {timeSlots.slots.map((slot, index) => {
                            const isDisabled = slot.isBooked || slot.isPast || !timeSlots.canBookMore;
                            const btnBg = slot.isBooked ? '$coolGray100' : (slot.isPast ? '$coolGray50' : '$white');
                            const borderColor = slot.isBooked ? '$coolGray200' : '#05261A';
                            const textColor = slot.isBooked || slot.isPast ? '$coolGray400' : '#05261A';

                            return (
                                <Pressable
                                    key={index}
                                    onPress={() => !isDisabled && onBook(slot.time)}
                                    disabled={isDisabled}
                                    bg={btnBg}
                                    borderWidth="$1"
                                    borderColor={isDisabled ? '$coolGray200' : borderColor}
                                    rounded="$lg"
                                    p="$3"
                                    opacity={isDisabled ? 0.6 : 1}
                                >
                                    <HStack justifyContent="space-between" alignItems="center">
                                        <Text fontWeight={isDisabled ? "normal" : "bold"} color={textColor}>
                                            {slot.time.format('LT')}
                                        </Text>
                                        {slot.isBooked ? (
                                            <Text size="xs" color="$red500">Ocupado</Text>
                                        ) : slot.isPast ? (
                                            <Text size="xs" color="$coolGray400">No disponible</Text>
                                        ) : (
                                            <Text size="xs" color="#E0F252" bg="#05261A" px="$2" py="$0.5" rounded="$sm">Disponible</Text>
                                        )}
                                    </HStack>
                                </Pressable>
                            );
                        })}
                    </VStack>
                </ScrollView>
            </ActionsheetContent>
        </Actionsheet>
    );
};

export default function AmenidadesScreen() {
    const { user } = useAuth(); // Usamos 'user' que viene del contexto con los datos fusionados
    const [selectedDate, setSelectedDate] = useState(moment().format('YYYY-MM-DD'));
    
    const [amenities, setAmenities] = useState([]);
    const [dailyReservations, setDailyReservations] = useState([]);
    const [targetFraccIds, setTargetFraccIds] = useState([]); // IDs de fraccionamientos permitidos (Padre + Hijo)
    
    const [loading, setLoading] = useState(true);
    const [selectedAmenity, setSelectedAmenity] = useState(null);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [isCalendarVisible, setIsCalendarVisible] = useState(false);

    // 1. DETERMINAR JERARQUÍA DE FRACCIONAMIENTOS
    useEffect(() => {
        const fetchHierarchy = async () => {
            if (!user?.fraccionamientoId) return;

            let ids = [user.fraccionamientoId]; // Siempre incluye el propio
            try {
                // Consultar si el fraccionamiento actual tiene un padre
                const fraccRef = doc(db, 'fraccionamientos', user.fraccionamientoId);
                const fraccSnap = await getDoc(fraccRef);
                
                if (fraccSnap.exists()) {
                    const data = fraccSnap.data();
                    if (data.parentFraccionamientoId) {
                        ids.push(data.parentFraccionamientoId); // Agregar el ID del padre
                    }
                }
            } catch (error) {
                console.error("Error al obtener jerarquía:", error);
            }
            setTargetFraccIds(ids);
        };

        fetchHierarchy();
    }, [user]);

    // 2. CARGAR AMENIDADES Y RESERVACIONES
    const fetchAmenitiesAndReservations = useCallback(async () => {
        if (targetFraccIds.length === 0) return;
        
        setLoading(true);
        try {
            // A. Amenidades (Filtradas por la lista de IDs permitidos)
            // Trae las amenidades del fraccionamiento actual Y del padre
            const amenitiesQuery = query(
                collection(db, 'amenities'),
                where('fraccionamientoId', 'in', targetFraccIds)
            );
            const amenitiesSnap = await getDocs(amenitiesQuery);
            setAmenities(amenitiesSnap.docs.map(d => ({ id: d.id, ...d.data() })));

            // B. Reservaciones del Día (Filtradas por la lista de IDs permitidos)
            const startOfDay = moment(selectedDate).startOf('day').toDate();
            const endOfDay = moment(selectedDate).endOf('day').toDate();

            const reservationsQuery = query(
                collection(db, 'reservations'),
                where('fraccionamientoId', 'in', targetFraccIds),
                where('startTime', '>=', startOfDay),
                where('startTime', '<=', endOfDay)
            );
            const reservationsSnap = await getDocs(reservationsQuery);
            setDailyReservations(reservationsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

        } catch (error) {
            console.error('Error fetching amenities/reservations:', error);
            Alert.alert('Error', 'No se pudieron cargar los datos.');
        } finally {
            setLoading(false);
        }
    }, [selectedDate, targetFraccIds]);

    useFocusEffect(useCallback(() => { 
        fetchAmenitiesAndReservations(); 
    }, [fetchAmenitiesAndReservations]));

    // --- HANDLERS ---

    const handleDayPress = (day) => {
        setSelectedDate(day.dateString);
        setIsCalendarVisible(false);
    };

    const handleOpenSlots = (amenity) => {
        const maxDays = amenity.rules?.maxAdvanceDays || 365;
        const diffDays = moment(selectedDate).diff(moment().startOf('day'), 'days');
        
        if (diffDays < 0) {
            Alert.alert("Fecha pasada", "No puedes reservar en fechas pasadas.");
            return;
        }
        if (diffDays > maxDays) {
            Alert.alert("Fecha no permitida", `Esta amenidad solo se puede reservar con ${maxDays} días de anticipación.`);
            return;
        }
        
        setSelectedAmenity(amenity);
        setIsModalVisible(true);
    };

    const handleBookSlot = (slotTime) => {
        const duration = selectedAmenity.rules?.durationSlotMinutes || 60;
        const endTime = moment(slotTime).add(duration, 'minutes').toDate();
        
        Alert.alert(
            "Confirmar Reservación",
            `¿Reservar "${selectedAmenity.name}" a las ${slotTime.format('LT')}?`,
            [
                { text: "Cancelar", style: "cancel" },
                {
                    text: "Confirmar", onPress: async () => {
                        try {
                            await addDoc(collection(db, 'reservations'), {
                                amenityId: selectedAmenity.id,
                                amenityName: selectedAmenity.name,
                                // Importante: Guardamos el fraccionamientoId DE LA AMENIDAD
                                // para que sea visible en el panel del administrador correcto.
                                fraccionamientoId: selectedAmenity.fraccionamientoId, 
                                userId: user.uid,
                                userName: user.name || user.email,
                                startTime: slotTime.toDate(),
                                endTime: endTime,
                                createdAt: serverTimestamp(),
                            });
                            
                            Alert.alert("¡Éxito!", "Tu reservación ha sido confirmada.");
                            setIsModalVisible(false);
                            fetchAmenitiesAndReservations(); // Refrescar para mostrar ocupado
                        } catch (error) { 
                            console.error(error);
                            Alert.alert("Error", "No se pudo realizar la reservación."); 
                        }
                    }
                }
            ]
        );
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#f0f2f5' }}>
            <Box p="$6">
                <Heading size="3xl" color="#05261A">Amenidades</Heading>
                <Text color="$coolGray500">Reserva espacios comunes.</Text>
            </Box>

            {/* --- CALENDARIO PLEGABLE --- */}
            {isCalendarVisible ? (
                <Box bg="$white" mx="$4" rounded="$2xl" shadow="1" p="$4" mb="$4">
                    <Calendar
                        onDayPress={handleDayPress}
                        markedDates={{ [selectedDate]: { selected: true, selectedColor: '#05261A', selectedTextColor: '#E0F252' } }}
                        minDate={moment().format('YYYY-MM-DD')}
                        theme={{ 
                            arrowColor: '#05261A', 
                            todayTextColor: '#05261A',
                            textDayFontWeight: '500',
                            textMonthFontWeight: 'bold',
                            textDayHeaderFontWeight: 'bold'
                        }}
                    />
                    <Button variant="link" size="sm" onPress={() => setIsCalendarVisible(false)} mt="$2">
                        <ButtonText color="$coolGray500">Cerrar Calendario</ButtonText>
                    </Button>
                </Box>
            ) : (
                <Pressable onPress={() => setIsCalendarVisible(true)} mx="$4" mb="$4">
                    <HStack bg="$white" p="$4" rounded="$2xl" shadow="1" alignItems="center" justifyContent="space-between" borderWidth="$1" borderColor="$coolGray200">
                        <HStack alignItems="center" space="md">
                            <Box bg="#E0F252" p="$2" rounded="$lg">
                                <Icon as={CalendarIcon} size="md" color="#05261A" />
                            </Box>
                            <VStack>
                                <Text size="xs" color="$coolGray500" textTransform="uppercase" fontWeight="bold">Fecha seleccionada</Text>
                                <Text fontWeight="bold" size="lg" color="#05261A">{moment(selectedDate).format('dddd, D [de] MMMM')}</Text>
                            </VStack>
                        </HStack>
                        <Text color="#05261A" fontWeight="bold">Cambiar</Text>
                    </HStack>
                </Pressable>
            )}

            <Box px="$4" flex={1}>
                {loading ? (
                    <Box flex={1} justifyContent="center" alignItems="center"><Spinner size="large" color="#05261A" /></Box>
                ) : (
                    <FlatList
                        data={amenities}
                        renderItem={({ item }) => <AmenityItem item={item} onSelect={handleOpenSlots} />}
                        keyExtractor={item => item.id}
                        ListEmptyComponent={
                            <Box bg="$white" rounded="$xl" p="$8" alignItems="center" mt="$4" shadow="1">
                                <Icon as={Info} size="xl" color="$coolGray300" />
                                <Text mt="$4" color="$coolGray500" textAlign="center">No hay amenidades disponibles para tu fraccionamiento.</Text>
                            </Box>
                        }
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingBottom: 40 }}
                    />
                )}
            </Box>

            <TimeSlotModal
                visible={isModalVisible}
                amenity={selectedAmenity}
                date={selectedDate}
                reservations={dailyReservations}
                onClose={() => setIsModalVisible(false)}
                onBook={handleBookSlot}
            />
        </SafeAreaView>
    );
}