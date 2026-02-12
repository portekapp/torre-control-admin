import { auth, db, storage } from '@/app/utils/firebaseClient';
import { FontAwesome5 } from '@expo/vector-icons';
import * as Linking from "expo-linking";
import { useFocusEffect } from 'expo-router';
import { collection, doc, getDocs, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { getFunctions, httpsCallable } from "firebase/functions";
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import moment from 'moment';
import 'moment/locale/es';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Importaciones para QR y compartir
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import QRCode from 'react-native-qrcode-svg';
import ViewShot from 'react-native-view-shot';

// --- NUEVAS IMPORTACIONES REQUERIDAS ---
import { Box, Divider, Heading, HStack, Switch, Text, VStack } from '@gluestack-ui/themed';
import * as ImagePicker from 'expo-image-picker';
import { Clock, Hourglass, Repeat, User, UserCheck, X } from 'lucide-react-native';
import DateTimePickerModal from "react-native-modal-datetime-picker";



// --- CONSTANTES DE DISEÑO Y DATOS ---
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";

// --- CONSTANTES DE DISEÑO ---
const PRIMARY_COLOR = '#fff';
const SECONDARY_COLOR = '#05261A';
const ALTERNATIVE_COLOR = '#E0F252';
const BACKGROUND_COLOR = '#FFFFFF';
const LIGHT_GREY_BG = '#F7F7F7';
const TEXT_COLOR_PRIMARY = '#062d22';
const TEXT_COLOR_SECONDARY = '#6E6E73';
const TEXT_COLOR_TERTIARY = '#AEAEB2';

const SHADOW_STYLE = Platform.select({
    ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12 },
    android: { elevation: 3 },
});

// --- LÓGICA DE ESTADO ACTUALIZADA ---
const STATUS_COLORS = {
    active: { color: '#E0F252', text: 'ACTIVA', icon: User },
    driveIn: { color: '#27AE60', text: 'DENTRO', icon: UserCheck }, // Verde para "Dentro"
    used: { color: '#737373', text: 'USADA', icon: Clock },
    inactive: { color: '#FF9500', text: 'INACTIVA', icon: X },
    rejected: { color: '#FF3B30', text: 'RECHAZADA', icon: X },
    pending_approval: { color: '#FFCC00', text: 'PENDIENTE', icon: Hourglass }
};

// 0=Lunes, 1=Martes... 6=Domingo
const DAYS_OF_WEEK = [1, 2, 3, 4, 5, 6, 0]; // Lunes (1) a Domingo (0) para moment().day()
const DAY_NAMES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

// --- COMPONENTES DEFINIDOS FUERA PARA CORREGIR BUG DE REACT ---

const VisitDetailModal = ({ visit, visible, onClose, onUpdate }) => {

    const qrCodeRef = useRef();
    const [comment, setComment] = useState('');
    const [isSavingComment, setIsSavingComment] = useState(false);

    const [isRecurring, setIsRecurring] = useState(false);
    const [freeAccess, setFreeAccess] = useState(false); // Nuevo estado para acceso libre
    const [schedule, setSchedule] = useState({ days: [], startTime: '08:00', endTime: '18:00' });
    const [isSavingRecurring, setIsSavingRecurring] = useState(false);
    const [isTimePickerVisible, setTimePickerVisible] = useState(false);
    const [timePickerTarget, setTimePickerTarget] = useState('startTime');

    const [newImageUri, setNewImageUri] = useState(null);
    const [visitorPhotoUrl, setVisitorPhotoUrl] = useState(null);

    useEffect(() => {
        if (visit) {
            setComment(visit.colonoComment || '');
            setIsRecurring(visit.isRecurring || false);
            setFreeAccess(visit.freeAccess || false);
            setSchedule(visit.recurringSchedule || { days: [], startTime: '08:00', endTime: '18:00' });
            setVisitorPhotoUrl(visit.visitorPhotoUrl || null);
            setNewImageUri(null);

            console.log(visit.visitDate)
        }
    }, [visit]);

    if (!visit) return null;

    const hasVehicleInfo = visit.vehicle && (visit.vehicle.plates || visit.vehicle.type || visit.vehicle.color);

    const uploadImageAsync = async (uri) => {
        const response = await fetch(uri);
        const blob = await response.blob();
        const storageRef = ref(storage, `visitor_photos/${visit.id}/${Date.now()}`);
        await uploadBytes(storageRef, blob);
        return await getDownloadURL(storageRef);
    };

    const handlePhotoPick = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permiso denegado', 'Se necesita acceso a la galería.');
            return;
        }
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.5,
        });
        if (!result.canceled) {
            setNewImageUri(result.assets[0].uri);
        }
    };

    const handleSaveComment = async () => {
        setIsSavingComment(true);
        try {
            const visitRef = doc(db, 'visits', visit.id);
            await updateDoc(visitRef, { colonoComment: comment });
            Alert.alert("Éxito", "Tu comentario ha sido guardado.");
            onUpdate();
        } catch (error) {
            Alert.alert("Error", "No se pudo guardar el comentario.");
        } finally {
            setIsSavingComment(false);
        }
    };

    const handleSaveRecurring = async () => {
        setIsSavingRecurring(true);
        try {
            let finalPhotoUrl = visitorPhotoUrl;
            if (newImageUri) {
                finalPhotoUrl = await uploadImageAsync(newImageUri);
            }

            const visitRef = doc(db, 'visits', visit.id);
            await updateDoc(visitRef, {
                isRecurring: isRecurring,
                freeAccess: isRecurring ? freeAccess : false,
                recurringSchedule: isRecurring && !freeAccess ? schedule : null,
                visitorPhotoUrl: isRecurring ? finalPhotoUrl : null
            });
            Alert.alert("Éxito", "Los ajustes de recurrencia han sido guardados.");
            onUpdate();
            setVisitorPhotoUrl(finalPhotoUrl);
            setNewImageUri(null);
        } catch (error) {
            Alert.alert("Error", "No se pudieron guardar los ajustes.");
        } finally {
            setIsSavingRecurring(false);
        }
    };

    const toggleDay = (dayIndex) => {
        if (freeAccess) return; // No permitir cambiar días si el acceso es libre
        setSchedule(prev => {
            const newDays = [...prev.days];
            if (newDays.includes(dayIndex)) {
                return { ...prev, days: newDays.filter(d => d !== dayIndex) };
            } else {
                newDays.push(dayIndex);
                return { ...prev, days: newDays };
            }
        });
    };

    const handleConfirmTime = (selectedTime) => {
        const timeString = moment(selectedTime).format('HH:mm');
        setSchedule(prev => ({ ...prev, [timePickerTarget]: timeString }));
        setTimePickerVisible(false);
    };

    const formatDateTime = (timestamp) => {
        if (!timestamp?.seconds) return 'No especificado';
        return new Date(timestamp.seconds * 1000).toLocaleString('es-ES', {
            day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    };

    const onShareAsync = async () => {
        if (!visit.qrId || !qrCodeRef.current) return;
        try {
            const uri = await qrCodeRef.current.capture();
            if (!(await Sharing.isAvailableAsync())) {
                Alert.alert("No disponible", "La función de compartir no está disponible en este dispositivo.");
                return;
            }
            await Sharing.shareAsync(uri);
        } catch (e) {
            console.log(e);
            Alert.alert("Error", "No se pudo compartir la imagen.");
        }
    };

    const onSaveImageAsync = async () => {
        if (!visit.qrId || !qrCodeRef.current) return;
        try {
            const { status } = await MediaLibrary.requestPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert("Permiso denegado", "Se necesita permiso para acceder a la galería.");
                return;
            }
            const uri = await qrCodeRef.current.capture();
            await MediaLibrary.saveToLibraryAsync(uri);
            Alert.alert("Éxito", "El código QR se ha guardado en tu galería.");
        } catch (e) {
            console.log(e);
            Alert.alert("Error", "No se pudo guardar la imagen.");
        }
    };


    const addToAppleWallet = async (visitId) => {
        try {
            if (Platform.OS !== "ios") {
                Alert.alert(
                    "No disponible",
                    "Apple Wallet solo está disponible en iPhone."
                );
                return;
            }

            const functions = getFunctions();
            const generatePass = httpsCallable(functions, "generateVisitPass");

            const res = await generatePass({ visitId });

            if (!res?.data?.url) {
                throw new Error("URL del pase no válida");
            }

            await Linking.openURL(res.data.url);
        } catch (error) {
            console.log(error);
            Alert.alert(
                "Error",
                "No se pudo agregar el pase a Apple Wallet."
            );
        }
    };


    const handleDeactivate = () => {
        Alert.alert(
            "Desactivar Visita",
            "¿Estás seguro? El código QR dejará de ser válido y la visita no podrá ingresar.",
            [
                { text: "Cancelar", style: "cancel" },
                {
                    text: "Sí, Desactivar", style: "destructive", onPress: async () => {
                        try {
                            const visitRef = doc(db, 'visits', visit.id);
                            await updateDoc(visitRef, { status: 'inactive' });
                            onUpdate();
                            onClose();
                        } catch (error) {
                            Alert.alert("Error", "No se pudo actualizar la visita.");
                        }
                    }
                }
            ]
        );
    };

    const previewPhotoUri = newImageUri || visitorPhotoUrl;

    return (
        <Modal animationType="slide" transparent={true} visible={visible} onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                        <FontAwesome5 name="times" size={24} color={TEXT_COLOR_TERTIARY} />
                    </TouchableOpacity>
                    <ScrollView showsVerticalScrollIndicator={false} style={{ width: '100%' }}>
                        <Text style={styles.modalTitle}>Detalles de la Visita</Text>

                        {visit.qrId && (visit.status === 'active' || visit.status === 'used') && (
                            <ViewShot
                                ref={qrCodeRef}
                                options={{ fileName: 'Pase-Visita', format: 'png', quality: 1.0 }}
                            >
                                <Box
                                    bg={"#00142E"}
                                    p="$6"
                                    rounded="$2xl"
                                    shadow="2"
                                    mt="$6"
                                    w={320}
                                    alignSelf="center"
                                >
                                    <VStack space="md" alignItems="center">
                                        <Heading color={COLOR_ACCENT} size="lg">
                                            PASE DE VISITA
                                        </Heading>

                                        <Box bg="$white" p="$4" rounded="$lg">
                                            <QRCode
                                                value={visit.qrId}
                                                size={180}
                                                color={"#00142E"}
                                            />
                                        </Box>

                                        <VStack space="sm" w="$full" alignItems="center">
                                            {visit.visitorName && (
                                                <Text size="lg" color="$white" fontWeight="$bold">
                                                    {visit.visitorName}
                                                </Text>
                                            )}

                                            <Divider bg="$coolGray500" my="$2" />

                                            {visit.colonoName && (
                                                <Text size="sm" color="$coolGray300">
                                                    Visita a:{' '}
                                                    <Text color="$white">{visit.colonoName}</Text>
                                                </Text>
                                            )}

                                            {visit.propertyAddress && (
                                                <Text size="sm" color="$coolGray300">
                                                    Propiedad:{' '}
                                                    <Text color="$white">{visit.propertyAddress}</Text>
                                                </Text>
                                            )}

                                            {visit.visitDate && (
                                                <Text size="sm" color="$coolGray300">
                                                    Fecha:{' '}
                                                    <Text color="$white">
                                                        {visit.isRecurring
                                                            ? 'RECURRENTE'
                                                            : moment(visit.visitDate.toDate()).format('D MMM YYYY')}
                                                    </Text>
                                                </Text>
                                            )}


                                            {visit.vehicle && visit.entryMethod !== 'Peatón' && (
                                                <Text size="sm" color="$coolGray300">
                                                    Vehículo:{' '}
                                                    <Text color="$white">
                                                        {visit.vehicle.plates} ({visit.vehicle.color})
                                                    </Text>
                                                </Text>
                                            )}
                                        </VStack>
                                    </VStack>
                                </Box>
                            </ViewShot>
                        )}


                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Visitante</Text>
                            <Text style={styles.detailValueLarge}>{visit.visitorName}</Text>
                        </View>

                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Comentarios para el Guardia</Text>
                            <TextInput
                                style={styles.commentInput}
                                placeholder="Añade instrucciones para el guardia..."
                                multiline
                                value={comment}
                                onChangeText={setComment}
                            />
                            <TouchableOpacity
                                style={[styles.modalButtonPrimary, { marginTop: 10, backgroundColor: SECONDARY_COLOR }]}
                                onPress={handleSaveComment}
                                disabled={isSavingComment}
                            >
                                {isSavingComment ? <ActivityIndicator color={BACKGROUND_COLOR} /> : <Text style={styles.modalButtonPrimaryText}>Guardar Comentario</Text>}
                            </TouchableOpacity>
                        </View>

                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Visita Recurrente</Text>
                            <HStack justifyContent="space-between" alignItems="center">
                                <Text style={styles.detailLabel}>Activar visita recurrente</Text>
                                <Switch
                                    value={isRecurring}
                                    onToggle={setIsRecurring}
                                    trackColor={{ false: "#E0E0E0", true: SECONDARY_COLOR }}
                                    thumbColor={isRecurring ? ALTERNATIVE_COLOR : "#f4f3f4"}
                                />
                            </HStack>
                            <Text style={styles.sectionDescription}>
                                Activa esto si es una visita de confianza (ej. trabajador) para que su QR no expire.
                            </Text>


                            {isRecurring && (
                                <View style={styles.recurringSection}>

                                    <Text style={styles.recurringTitle}>Foto del Visitante</Text>
                                    <View style={styles.photoContainer}>
                                        <View style={styles.photoContainer}>
                                            <Image
                                                source={previewPhotoUri ? { uri: previewPhotoUri } : require('../assets/female-avatar.png')} // Debes tener un placeholder en tu proyecto
                                                style={styles.avatarPreview}
                                            />
                                            <TouchableOpacity onPress={handlePhotoPick}>
                                                <Text style={styles.changePhotoText}>Cambiar Foto</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>

                                    <Text style={styles.recurringTitle}>Horario de Acceso Permitido</Text>

                                    <HStack justifyContent="space-between" alignItems="center" mb="$3">
                                        <Text style={[styles.detailLabel, freeAccess && styles.disabledText]}>Acceso Libre (24/7)</Text>
                                        <Switch
                                            value={freeAccess}
                                            onToggle={setFreeAccess}
                                            trackColor={{ false: "#E0E0E0", true: SECONDARY_COLOR }}
                                            thumbColor={freeAccess ? ALTERNATIVE_COLOR : "#f4f3f4"}
                                        />
                                    </HStack>

                                    <View style={freeAccess ? { opacity: 0.4 } : { opacity: 1.0 }}>
                                        <Text style={[styles.detailLabel, freeAccess && styles.disabledText]}>Días Permitidos</Text>
                                        <HStack justifyContent="space-between" my="$3">
                                            {DAY_NAMES.map((day, index) => (
                                                <TouchableOpacity
                                                    key={index}
                                                    style={[styles.dayChip, schedule.days.includes(DAYS_OF_WEEK[index]) && styles.dayChipActive, freeAccess && styles.disabledChip]}
                                                    onPress={() => toggleDay(DAYS_OF_WEEK[index])}
                                                    disabled={freeAccess}
                                                >
                                                    <Text style={[styles.dayChipText, schedule.days.includes(DAYS_OF_WEEK[index]) && styles.dayChipTextActive, freeAccess && styles.disabledText]}>{day}</Text>
                                                </TouchableOpacity>
                                            ))}
                                        </HStack>

                                        <HStack justifyContent="space-between" mt="$2" space="md">
                                            <View style={{ flex: 1 }}>
                                                <Text style={[styles.detailLabel, freeAccess && styles.disabledText]}>Desde</Text>
                                                <Pressable style={[styles.timeInput, freeAccess && styles.disabledInput]} onPress={() => { setTimePickerTarget('startTime'); setTimePickerVisible(true); }} disabled={freeAccess}>
                                                    <Clock size={16} color={freeAccess ? TEXT_COLOR_TERTIARY : TEXT_COLOR_SECONDARY} />
                                                    <Text style={[styles.timeInputText, freeAccess && styles.disabledText]}>{schedule.startTime}</Text>
                                                </Pressable>
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[styles.detailLabel, freeAccess && styles.disabledText]}>Hasta</Text>
                                                <Pressable style={[styles.timeInput, freeAccess && styles.disabledInput]} onPress={() => { setTimePickerTarget('endTime'); setTimePickerVisible(true); }} disabled={freeAccess}>
                                                    <Clock size={16} color={freeAccess ? TEXT_COLOR_TERTIARY : TEXT_COLOR_SECONDARY} />
                                                    <Text style={[styles.timeInputText, freeAccess && styles.disabledText]}>{schedule.endTime}</Text>
                                                </Pressable>
                                            </View>
                                        </HStack>
                                    </View>

                                    <TouchableOpacity
                                        style={[styles.modalButtonPrimary, { marginTop: 20, backgroundColor: PRIMARY_COLOR }]}
                                        onPress={handleSaveRecurring}
                                        disabled={isSavingRecurring}
                                    >
                                        {isSavingRecurring ? <ActivityIndicator color={BACKGROUND_COLOR} /> : <Text style={styles.modalButtonPrimaryText}>Guardar Horario y Foto</Text>}
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>

                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Información de Contacto</Text>
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Tipo:</Text>
                                <Text style={styles.detailValue}>{visit.visitType || 'N/A'}</Text>
                            </View>
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Teléfono:</Text>
                                <Text style={styles.detailValue}>{visit.visitorPhone || 'N/A'}</Text>
                            </View>
                        </View>

                        {!isRecurring && (
                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>Horario de la Visita</Text>
                                <View style={styles.detailRow}>
                                    <Text style={styles.detailLabel}>Desde:</Text>
                                    <Text style={styles.detailValue}>{formatDateTime(visit.visitStartDate)}</Text>
                                </View>
                                <View style={styles.detailRow}>
                                    <Text style={styles.detailLabel}>Hasta:</Text>
                                    <Text style={styles.detailValue}>{formatDateTime(visit.visitEndDate)}</Text>
                                </View>
                            </View>
                        )}


                        {hasVehicleInfo && (
                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>Vehículo</Text>
                                <View style={styles.detailRow}>
                                    <Text style={styles.detailLabel}>Placas:</Text>
                                    <Text style={styles.detailValue}>{visit.vehicle.plates || 'N/A'}</Text>
                                </View>
                                <View style={styles.detailRow}>
                                    <Text style={styles.detailLabel}>Tipo:</Text>
                                    <Text style={styles.detailValue}>{visit.vehicle.type || 'N/A'}</Text>
                                </View>
                                <View style={styles.detailRow}>
                                    <Text style={styles.detailLabel}>Color:</Text>
                                    <Text style={styles.detailValue}>{visit.vehicle.color || 'N/A'}</Text>
                                </View>
                            </View>
                        )}

                        {visit.qrId && (visit.status === 'active' || visit.status === 'used') && (
                            <View style={styles.modalButtonGroup}>
                                <TouchableOpacity style={styles.modalButtonSecondary} onPress={onSaveImageAsync}>
                                    <Text style={styles.modalButtonSecondaryText}>Guardar QR</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.modalButtonSecondary} onPress={onShareAsync}>
                                    <Text style={styles.modalButtonSecondaryText}>Compartir QR</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                        {visit.status === 'active' && (
                            <TouchableOpacity style={styles.modalButtonPrimary} onPress={handleDeactivate}>
                                <Text style={styles.modalButtonPrimaryText}>Desactivar Visita</Text>
                            </TouchableOpacity>
                        )}


                        {/* BOTÓN APPLE WALLET */}
                        {Platform.OS === "ios" && (
                            <TouchableOpacity
                                style={styles.modalButtonPrimary}
                                onPress={() => addToAppleWallet(visit.id)}
                            >
                                <Text style={styles.modalButtonPrimaryText}>
                                    Agregar a Wallet
                                </Text>
                            </TouchableOpacity>
                        )}


                    </ScrollView>
                </View>
            </View>

            <DateTimePickerModal
                isVisible={isTimePickerVisible}
                mode="time"
                onConfirm={handleConfirmTime}
                onCancel={() => setTimePickerVisible(false)}
                is24Hour={true}
                date={new Date()}
                headerTextIOS="Seleccionar Hora"
                confirmTextIOS="Confirmar"
                cancelTextIOS="Cancelar"
            />
        </Modal>
    );
};

const VisitItem = React.memo(({ item, onPress }) => {

    let displayStatus;
    if (item.status === 'active') {
        if (item.track === 'driveIn') {
            displayStatus = STATUS_COLORS.driveIn;
        } else {
            displayStatus = STATUS_COLORS.active;
        }
    } else {
        const statusKey = item.status in STATUS_COLORS ? item.status : 'inactive';
        displayStatus = STATUS_COLORS[statusKey];
    }

    const badgeTextColor = displayStatus.color === '#E0F252' ? '#05261A' : '#FFFFFF';
    const IconComponent = displayStatus.icon;

    return (
        <TouchableOpacity style={styles.visitItem} onPress={onPress}>
            <Box
                bg={displayStatus.color}
                rounded="$full"
                p="$3"
                alignItems="center"
                justifyContent="center"
                w={50}
                h={50}
            >
                <IconComponent size={24} color={badgeTextColor} />
            </Box>
            <View style={styles.visitDetails}>
                <Text style={styles.visitorName}>{item.visitorName}</Text>
                <HStack alignItems="center" space="md">
                    <Text style={styles.visitDate}>
                        {item.visitStartDate ? new Date(item.visitStartDate.seconds * 1000).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }) : 'Fecha no disponible'}
                    </Text>
                    {item.isRecurring && <Repeat size={14} color={TEXT_COLOR_SECONDARY} />}
                </HStack>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: displayStatus.color }]}>
                <Text style={[styles.statusBadgeText, { color: badgeTextColor }]}>{displayStatus.text}</Text>
            </View>
        </TouchableOpacity>
    );
});


// --- PANTALLA PRINCIPAL ---
export default function VisitasScreen() {
    const [visits, setVisits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [selectedVisit, setSelectedVisit] = useState(null);

    const fetchVisits = async () => {
        setLoading(true);
        try {
            const currentUser = auth.currentUser;
            if (!currentUser) {
                setVisits([]);
                return;
            };
            const threeMonthsAgo = new Date();
            threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
            const q = query(
                collection(db, 'visits'),
                where('colonoId', '==', currentUser.uid),
                where('createdAt', '>=', threeMonthsAgo),
                where('status', '!=', 'pending_approval'),
                orderBy('status'),
                orderBy('createdAt', 'desc')
            );
            const querySnapshot = await getDocs(q);
            setVisits(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (error) {
            console.error("Error al obtener las visitas: ", error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(useCallback(() => { fetchVisits(); }, []));

    const handleItemPress = useCallback((item) => {
        setSelectedVisit(item);
        setIsModalVisible(true);
    }, []);

    const handleCloseModal = useCallback(() => {
        setIsModalVisible(false);
        setSelectedVisit(null);
    }, []);

    const renderVisitItem = useCallback(({ item }) => (
        <VisitItem item={item} onPress={() => handleItemPress(item)} />
    ), [handleItemPress]);

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.headerContainer}>
                <Text style={styles.header}>Mis Visitas</Text>
            </View>

            {loading ? (
                <ActivityIndicator size="large" color={PRIMARY_COLOR} style={{ marginTop: 20 }} />
            ) : (
                <FlatList
                    data={visits}
                    renderItem={renderVisitItem}
                    keyExtractor={item => item.id}
                    ListEmptyComponent={<Text style={styles.emptyText}>No tienes visitas recientes.</Text>}
                    contentContainerStyle={{ paddingBottom: 100 }}
                    initialNumToRender={10}
                    maxToRenderPerBatch={10}
                    windowSize={10}
                />
            )}

            <VisitDetailModal
                visible={isModalVisible}
                onClose={handleCloseModal}
                visit={selectedVisit}
                onUpdate={fetchVisits}
            />
        </SafeAreaView>
    );
}

// --- HOJA DE ESTILOS COMPLETA (CON NUEVOS ESTILOS) ---
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: LIGHT_GREY_BG },
    headerContainer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 15 },
    header: { fontSize: 34, fontWeight: 'bold', color: TEXT_COLOR_PRIMARY },
    fab2: { position: 'absolute', right: 24, bottom: 120, backgroundColor: SECONDARY_COLOR, width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', ...SHADOW_STYLE },
    fab: { position: 'absolute', right: 24, bottom: 40, backgroundColor: PRIMARY_COLOR, width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', ...SHADOW_STYLE },
    emptyText: { textAlign: 'center', marginTop: 50, color: TEXT_COLOR_SECONDARY, fontSize: 16 },
    visitItem: { flexDirection: 'row', backgroundColor: BACKGROUND_COLOR, paddingVertical: 20, paddingHorizontal: 24, marginVertical: 8, marginHorizontal: 16, borderRadius: 16, alignItems: 'center', ...SHADOW_STYLE },
    visitIcon: { width: 30, alignItems: 'center' },
    visitDetails: { flex: 1, marginLeft: 15 },
    visitorName: { fontSize: 17, fontWeight: '600', color: TEXT_COLOR_PRIMARY },
    visitDate: { fontSize: 15, color: TEXT_COLOR_SECONDARY, marginTop: 4 },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, height: 26 },
    statusBadgeText: { color: "#05261A", fontWeight: 'bold', fontSize: 11, textTransform: 'uppercase' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: BACKGROUND_COLOR, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, width: '100%', maxHeight: '90%', ...SHADOW_STYLE },
    closeButton: { position: 'absolute', top: 15, right: 15, zIndex: 1, padding: 10 },
    modalTitle: { fontSize: 26, fontWeight: 'bold', marginBottom: 24, color: TEXT_COLOR_PRIMARY, textAlign: 'center' },
    qrContainer: { alignItems: 'center', marginVertical: 10 },
    qrBackground: { padding: 15, backgroundColor: BACKGROUND_COLOR, borderRadius: 16, borderWidth: 1, borderColor: '#eee' },
    section: { alignSelf: 'stretch', marginTop: 15, borderTopWidth: 1, borderTopColor: '#f0f0f0', paddingTop: 20 },
    sectionTitle: { fontSize: 14, fontWeight: 'bold', color: TEXT_COLOR_TERTIARY, textTransform: 'uppercase', marginBottom: 12 },
    sectionDescription: { fontSize: 14, color: TEXT_COLOR_SECONDARY, lineHeight: 20, marginTop: 8 },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    detailLabel: { fontSize: 16, color: TEXT_COLOR_SECONDARY },
    detailValue: { fontSize: 16, color: TEXT_COLOR_PRIMARY, fontWeight: '600', flex: 1, textAlign: 'right', marginLeft: 10 },
    detailValueLarge: { fontSize: 20, color: TEXT_COLOR_PRIMARY, fontWeight: '600' },
    modalButtonGroup: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 20, gap: 12 },
    modalButtonPrimary: { backgroundColor: "#000", paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 12 },
    modalButtonPrimaryText: { color: BACKGROUND_COLOR, fontWeight: 'bold', fontSize: 16 },
    modalButtonSecondary: { flex: 1, backgroundColor: LIGHT_GREY_BG, paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
    modalButtonSecondaryText: { color: TEXT_COLOR_PRIMARY, fontWeight: 'bold', fontSize: 16 },
    commentInput: { backgroundColor: LIGHT_GREY_BG, height: 100, borderRadius: 12, padding: 15, fontSize: 16, textAlignVertical: 'top', color: TEXT_COLOR_PRIMARY, borderWidth: 1, borderColor: '#EFEFEF' },
    recurringSection: { marginTop: 16, backgroundColor: LIGHT_GREY_BG, padding: 15, borderRadius: 12 },
    recurringTitle: { fontSize: 16, fontWeight: 'bold', color: TEXT_COLOR_PRIMARY, marginBottom: 15 },
    dayChip: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E0E0E0', justifyContent: 'center', alignItems: 'center' },
    dayChipActive: { backgroundColor: PRIMARY_COLOR, ...SHADOW_STYLE },
    dayChipText: { fontSize: 14, fontWeight: 'bold', color: TEXT_COLOR_SECONDARY },
    dayChipTextActive: { color: BACKGROUND_COLOR },
    timeInput: { flexDirection: 'row', alignItems: 'center', backgroundColor: BACKGROUND_COLOR, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: '#EFEFEF' },
    timeInputText: { fontSize: 16, color: TEXT_COLOR_PRIMARY, fontWeight: '500', marginLeft: 8 },
    photoContainer: {
        alignItems: 'center',
        marginBottom: 15,
    },
    avatarPreview: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#E0E0E0',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 10,
        borderWidth: 2,
        borderColor: PRIMARY_COLOR
    },
    changePhotoText: {
        fontSize: 16,
        color: SECONDARY_COLOR,
        fontWeight: '600',
    },
    // --- NUEVOS ESTILOS PARA ELEMENTOS DESHABILITADOS ---
    disabledText: {
        color: TEXT_COLOR_TERTIARY,
    },
    disabledChip: {
        backgroundColor: '#E0E0E0',
        opacity: 0.7,
    },
    disabledInput: {
        backgroundColor: '#EFEFEF',
        opacity: 0.7,
    }
});