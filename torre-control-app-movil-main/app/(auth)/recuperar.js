// app/(auth)/recuperar.js
import { router } from 'expo-router';
import { sendPasswordResetEmail } from 'firebase/auth';
import React, { useState } from 'react';
import { Alert, Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { auth } from '../utils/firebaseClient';

export default function PasswordRecovery() {
    const [email, setEmail] = useState('');

    const handleReset = async () => {
        if (!email) {
            Alert.alert("Error", "Por favor, ingresa tu correo electrónico.");
            return;
        }
        try {
            await sendPasswordResetEmail(auth, email);
            Alert.alert(
                "Revisa tu correo",
                "Se ha enviado un enlace para restablecer tu contraseña.",
                [{ text: "OK", onPress: () => router.back() }]
            );
        } catch (error) {
            Alert.alert("Error", "No se pudo enviar el correo. Verifica que esté escrito correctamente.");
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Recuperar Contraseña</Text>
            <TextInput
                style={styles.input}
                placeholder="Tu correo electrónico"
                value={email}
                onChangeText={setEmail}
            />
            <Button title="Enviar enlace de recuperación" onPress={handleReset} />
        </View>
    );
}
// Usa los mismos estilos del login
const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', padding: 20 },
    title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
    input: { height: 40, borderColor: 'gray', borderWidth: 1, marginBottom: 12, paddingHorizontal: 8, borderRadius: 5 },
});