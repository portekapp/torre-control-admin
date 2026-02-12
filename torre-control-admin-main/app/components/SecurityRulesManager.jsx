'use client';
import { useState, useEffect } from 'react';
import { db } from '../utils/firebaseClient';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';

export default function SecurityRulesManager() {
    const [rules, setRules] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const rulesRef = doc(db, 'security_config', 'rules');
        const unsubscribe = onSnapshot(rulesRef, (doc) => {
            if (doc.exists()) {
                setRules(doc.data());
            } else {
                // Crear configuración por defecto si no existe
                setRules({
                    maxSpeed: 20,
                    speedAlertLevel: 'warning',
                    enableGeofencing: true,
                    enableSpeedAlerts: true,
                    updatedAt: new Date()
                });
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const handleSave = async () => {
        setSaving(true);
        try {
            await setDoc(doc(db, 'security_config', 'rules'), {
                ...rules,
                updatedAt: new Date()
            });
            alert('Reglas guardadas correctamente');
        } catch (error) {
            console.error('Error saving rules:', error);
            alert('Error al guardar las reglas');
        } finally {
            setSaving(false);
        }
    };

    const updateRule = (key, value) => {
        setRules(prev => ({ ...prev, [key]: value }));
    };

    if (loading) {
        return <div className="p-4 text-center">Cargando reglas...</div>;
    }

    return (
        <div className="bg-white rounded-lg shadow border p-6">
            <h2 className="text-xl font-bold text-gray-800 mb-6">⚙️ Configuración de Seguridad</h2>

            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Velocidad */}
                    <div className="border rounded-lg p-4">
                        <h3 className="font-semibold text-gray-800 mb-3">🚗 Límites de Velocidad</h3>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Velocidad Máxima Global (km/h)
                                </label>
                                <input
                                    type="number"
                                    value={rules.maxSpeed}
                                    onChange={(e) => updateRule('maxSpeed', parseInt(e.target.value))}
                                    className="w-full border rounded-lg px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Nivel de Alerta
                                </label>
                                <select
                                    value={rules.speedAlertLevel}
                                    onChange={(e) => updateRule('speedAlertLevel', e.target.value)}
                                    className="w-full border rounded-lg px-3 py-2"
                                >
                                    <option value="info">Informativo</option>
                                    <option value="warning">Advertencia</option>
                                    <option value="danger">Peligro</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Funcionalidades */}
                    <div className="border rounded-lg p-4">
                        <h3 className="font-semibold text-gray-800 mb-3">🔧 Funcionalidades</h3>
                        <div className="space-y-3">
                            <label className="flex items-center space-x-3">
                                <input
                                    type="checkbox"
                                    checked={rules.enableGeofencing}
                                    onChange={(e) => updateRule('enableGeofencing', e.target.checked)}
                                    className="rounded"
                                />
                                <span className="text-sm text-gray-700">Activar Geocercas</span>
                            </label>

                            <label className="flex items-center space-x-3">
                                <input
                                    type="checkbox"
                                    checked={rules.enableSpeedAlerts}
                                    onChange={(e) => updateRule('enableSpeedAlerts', e.target.checked)}
                                    className="rounded"
                                />
                                <span className="text-sm text-gray-700">Activar Alertas de Velocidad</span>
                            </label>
                        </div>
                    </div>
                </div>

                <div className="flex justify-end">
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                    >
                        {saving ? 'Guardando...' : 'Guardar Configuración'}
                    </button>
                </div>
            </div>
        </div>
    );
}