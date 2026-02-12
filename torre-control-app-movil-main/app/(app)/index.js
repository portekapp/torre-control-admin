// app/(app)/index.js
import React from 'react';
import { ActivityIndicator, View } from 'react-native';

// Esta es la pantalla por defecto del grupo (app).
// En la práctica, el usuario la verá por una fracción de segundo
// antes de que el _layout.js lo redirija al login o a su perfil.
export default function AppIndex() {

    console.log("aqui");
    return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="large" />
        </View>
    );
}