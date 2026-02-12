// app/(admin)/parametros/page.jsx
"use client";
import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/app/utils/firebaseClient';

export default function ParametrosPage() {
    const [settings, setSettings] = useState({ enableDelinquentAlerts: false });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchSettings = async () => {
            const settingsRef = doc(db, 'settings', 'main');
            const docSnap = await getDoc(settingsRef);
            if (docSnap.exists()) {
                setSettings(docSnap.data());
            }
            setLoading(false);
        };
        fetchSettings();
    }, []);

    const handleSave = async () => {
        await setDoc(doc(db, 'settings', 'main'), settings);
        alert('Parámetros guardados');
    };

    if (loading) return <p>Cargando...</p>;

    return (
        <div>
            <h1 className="text-3xl font-bold mb-6">Parámetros del Sistema</h1>
            <div className="bg-white p-6 rounded-lg shadow-md">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold">Alertas de Propiedades Morosas</h2>
                        <p className="text-sm text-gray-500">Activa para notificar en la app de guardias.</p>
                    </div>
                    <label className="switch">
                        <input
                            type="checkbox"
                            checked={settings.enableDelinquentAlerts}
                            onChange={(e) => setSettings({ ...settings, enableDelinquentAlerts: e.target.checked })}
                        />
                        <span className="slider round"></span>
                    </label>
                </div>
                <button onClick={handleSave} className="mt-6 px-4 py-2 bg-blue-600 text-white rounded">Guardar Cambios</button>
            </div>
        </div>
    );
}

/* Agrega CSS para el toggle switch si es necesario */