"use client";
import React from 'react';
import { db } from '@/app/utils/firebaseClient';
import { doc, setDoc } from 'firebase/firestore';
import { useDocumentData } from 'react-firebase-hooks/firestore';
import moment from 'moment';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, Smartphone, Shield } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function ConfiguracionPage() {
    const [configDoc, loading, error] = useDocumentData(doc(db, 'config', 'system'));

    const handleModeToggle = async (isDirectMode) => {
        try {
            await setDoc(doc(db, 'config', 'system'), {
                multirepartoDirecto: isDirectMode,
                updatedAt: new Date()
            }, { merge: true });
        } catch (err) {
            console.error("Error al actualizar la configuración:", err);
            alert("No se pudo guardar el cambio.");
        }
    };

    return (
        <div className="w-full space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Configuración del Sistema</h1>
                    <p className="text-gray-500">Ajusta los parámetros de funcionamiento del residencial.</p>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Módulo de Multi-Reparto</CardTitle>
                    <CardDescription>
                        Configura cómo deben registrarse los repartidores (Amazon, CFE, etc.) en la página pública.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {loading ? (
                        <Skeleton className="h-24 w-full" />
                    ) : (
                        <div className="flex items-center justify-between space-x-4 rounded-md border p-4">
                            <div className="flex-1 space-y-1">
                                <Label htmlFor="direct-mode" className="text-lg font-semibold">Modo Directo a Colono</Label>
                                <p className="text-sm text-muted-foreground">
                                    Si está <span className="font-bold text-green-600">activo</span>, el repartidor deberá ingresar los teléfonos de los colonos y se les enviará una solicitud de aprobación.
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Si está <span className="font-bold text-red-600">inactivo</span>, el repartidor solo registrará su nombre y compañía, y la solicitud irá directo al guardia (sin notificar a colonos).
                                </p>
                            </div>
                            <Switch
                                id="direct-mode"
                                checked={configDoc?.multirepartoDirecto || false}
                                onCheckedChange={handleModeToggle}
                            />
                        </div>
                    )}

                    <Alert variant="default" className="bg-blue-50 border-blue-200">
                        <AlertCircle className="h-4 w-4 text-blue-700" />
                        <AlertTitle className="text-blue-800">¿Cuál modo elegir?</AlertTitle>
                        <AlertDescription className="text-blue-700">
                            <strong className="flex items-center"><Smartphone className="h-4 w-4 mr-1" /> Modo Directo (Recomendado):</strong> Aumenta la seguridad. El colono siempre está enterado y aprueba la entrada.
                            <br />
                            <strong className="flex items-center mt-1"><Shield className="h-4 w-4 mr-1" /> Modo Guardia:</strong> Más rápido para el repartidor, pero el guardia tiene toda la responsabilidad de verificar y contactar al colono si es necesario.
                        </AlertDescription>
                    </Alert>
                </CardContent>
            </Card>
        </div>
    );
}