"use client";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions"; // Importar httpsCallable aquí
import { getStorage } from "firebase/storage";

// 1. SINTAXIS CORRECTA PARA EXPORTAR
export const firebaseConfig = {
    apiKey: "AIzaSyAlXOn0Ak1Z_9jB8fO-tlCO_O7mVxZOKdA",
    authDomain: "torre-de-control-8a023.firebaseapp.com",
    projectId: "torre-de-control-8a023",
    storageBucket: "torre-de-control-8a023.firebasestorage.app",
    messagingSenderId: "389181206564",
    appId: "1:389181206564:web:9fba53911eba66466f28b1",
    measurementId: "G-LBF4D2ZWD"
};

// 2. SINTAXIS MODERNA (v9)
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// 3. INICIALIZACIÓN MODULAR DE SERVICIOS
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app); // Exportar 'functions'

// 4. EXPORTAR 'httpsCallable' PARA FACILIDAD
export { httpsCallable };