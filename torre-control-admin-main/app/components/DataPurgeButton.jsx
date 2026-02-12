"use client";
import React, { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/app/utils/firebaseClient';
import { Button } from "@/components/ui/button";
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
    AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
    AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import { Loader2, Trash2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function DataPurgeButton() {
    const [isPurging, setIsPurging] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const handlePurge = async () => {
        setIsPurging(true);
        setError('');
        setSuccess('');
        try {
            // 1. Apuntar a la Cloud Function que desplegarás
            const purgeOldLogs = httpsCallable(functions, 'purgeOldLogs');

            // 2. Llamar a la función
            const result = await purgeOldLogs();

            // 3. Mostrar éxito
            setSuccess(result.data.message);
        } catch (err) {
            console.error("Error al purgar:", err);
            setError(err.message);
        } finally {
            setIsPurging(false);
        }
    };

    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button variant="destructive">
                    <Trash2 className="mr-2 h-4 w-4" /> Depurar Registros Antiguos
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Esta acción eliminará permanentemente todos los registros de acceso (`accessLogs` y `freeAccess`)
                        con más de 6 meses de antigüedad. Esta acción no se puede deshacer.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    {error && <Alert variant="destructive"><AlertTitle>Error</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
                    {success && <Alert variant="default" className="bg-green-100 border-green-200"><AlertTitle>Éxito</AlertTitle><AlertDescription>{success}</AlertDescription></Alert>}
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={handlePurge} disabled={isPurging} className="bg-red-600 hover:bg-red-700">
                        {isPurging && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {isPurging ? 'Depurando...' : 'Sí, eliminar'}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}