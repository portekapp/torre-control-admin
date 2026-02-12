// app/(app)/colono/index.js
import { useAuth } from '@/app/context/AuthContext';
import React from 'react';
import { Button, Text, View } from 'react-native';
export default function ColonoHome() {
    const { logout } = useAuth();
    return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ fontSize: 24 }}>Bienvenido, Colono</Text>
            <Button title="Cerrar Sesión" onPress={logout} />
        </View>
    );
}