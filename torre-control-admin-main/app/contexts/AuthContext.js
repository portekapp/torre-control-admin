"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../utils/firebaseClient';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            if (currentUser) {
                try {
                    const userDocRef = doc(db, 'users', currentUser.uid);
                    const userDocSnap = await getDoc(userDocRef);

                    if (userDocSnap.exists()) {
                        const userData = userDocSnap.data();

                        // RF-02: Perfilamiento. 
                        // Permitimos 'admin' (Super) y 'fraccionamiento_admin' (Local)
                        const allowedRoles = ['admin', 'fraccionamiento_admin'];

                        if (allowedRoles.includes(userData.role)) {
                            // --- CLAVE: Fusionamos Auth + Firestore ---
                            setUser({
                                uid: currentUser.uid,
                                email: currentUser.email,
                                ...userData // Esto inyecta 'role', 'fraccionamientoId', etc.
                            });
                        } else {
                            // Si es colono o guardia, no tiene acceso al panel web
                            console.warn("Acceso denegado: Rol no autorizado para panel web.");
                            await signOut(auth);
                            setUser(null);
                        }
                    } else {
                        // El usuario existe en Auth pero no en la DB
                        await signOut(auth);
                        setUser(null);
                    }
                } catch (error) {
                    console.error("Error al verificar rol:", error);
                    setUser(null);
                }
            } else {
                setUser(null);
            }
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const login = (email, password) => {
        return signInWithEmailAndPassword(auth, email, password);
    };

    const logout = () => {
        return signOut(auth);
    };

    const value = { user, loading, login, logout };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};