import { Redirect, Stack, router } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import {
    cleanupNotificationListeners,
    defineNotificationCategories,
    setupNotificationListeners
} from '../utils/notificationService';

export default function AppLayout() {
    const { user, userRole, loading } = useAuth();

    // 🔵 1) Manejo de navegación según rol
    useEffect(() => {
        if (!loading && user) {
            if (userRole === 'colono') router.replace('/colono/solicitudes');
            if (userRole === 'guardia') router.replace('/guardia');
        }
    }, [user, userRole, loading]);

    // 🔵 2) Configurar notificaciones y listeners UNA SOLA VEZ
    useEffect(() => {
        let isMounted = true;

        const init = async () => {
            await defineNotificationCategories();  // Primero crear categorías
            if (!isMounted) return;

            setupNotificationListeners();         // Luego registrar listeners
        };

        init();

        return () => {
            isMounted = false;
            cleanupNotificationListeners();        // Limpieza correcta
        };
    }, []);

    // 🔵 3) Pantalla cargando
    if (loading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#007AFF" />
            </View>
        );
    }

    // 🔵 4) Usuario no logueado → enviar login
    if (!user) return <Redirect href="/login" />;

    // 🔵 5) Render normal
    return <Stack screenOptions={{ headerShown: false }} />;
}
