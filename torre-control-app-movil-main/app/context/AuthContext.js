import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db } from '../utils/firebaseClient';

const AuthContext = createContext();

export function useAuth() {
    return useContext(AuthContext);
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [userData, setUserData] = useState(null);
    const [userRole, setUserRole] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            if (currentUser) {
                const userDocRef = doc(db, 'users', currentUser.uid);
                const userDocSnap = await getDoc(userDocRef);
                if (userDocSnap.exists()) {
                    setUser(currentUser);
                    setUserRole(userDocSnap.data().role);
                } else {
                    await signOut(auth);
                }
            } else {
                setUser(null);
                setUserRole(null);
            }
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    // --- 1. CAMBIO CLAVE: `login` ahora es asíncrono y devuelve el rol ---
    const login = async (email, password) => {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        if (userCredential.user) {
            const userDocRef = doc(db, 'users', userCredential.user.uid);
            const userDocSnap = await getDoc(userDocRef);
            if (userDocSnap.exists()) {
                const role = userDocSnap.data().role;
                // Actualiza el estado del contexto internamente
                setUser(userCredential.user);
                setUserData(userDocSnap.data())
                setUserRole(role);
                // Devuelve el rol para que la pantalla de login sepa a dónde ir
                return role;
            } else {
                // Si no hay perfil, desloguea y lanza un error
                await signOut(auth);
                throw new Error("El perfil del usuario no fue encontrado en la base de datos.");
            }
        }
        throw new Error("No se pudo iniciar sesión.");
    };

    const logout = () => signOut(auth);

    const value = { user, userData, userRole, loading, login, logout };
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}