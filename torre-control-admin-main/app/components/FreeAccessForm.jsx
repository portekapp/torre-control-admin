"use client";
import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '@/app/contexts/AuthContext';
import { db } from '@/app/utils/firebaseClient';
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from 'lucide-react';

const accessSchema = z.object({
    name: z.string().min(3, { message: "El nombre es obligatorio." }),
    company: z.string().min(2, { message: "La empresa es obligatoria." }),
    identification: z.string().min(5, { message: "La identificación es obligatoria." }),
    phone: z.string().optional(),
    reason: z.string().min(5, { message: "El motivo es obligatorio." }),
    vehiclePlates: z.string().optional(),
    vehicleInfo: z.string().optional(),
});

export default function FreeAccessForm({ entry, onClose, onSave }) {
    const { user } = useAuth();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const isEditing = !!entry;

    const form = useForm({
        resolver: zodResolver(accessSchema),
        defaultValues: {
            name: '', company: '', identification: '', phone: '',
            reason: '', vehiclePlates: '', vehicleInfo: ''
        },
    });

    useEffect(() => {
        if (isEditing && entry) {
            form.reset({
                name: entry.name || '',
                company: entry.company || '',
                identification: entry.identification || '',
                phone: entry.phone || '',
                reason: entry.reason || '',
                vehiclePlates: entry.vehiclePlates || '',
                vehicleInfo: entry.vehicleInfo || '',
            });
        }
    }, [entry, isEditing, form]);

    const onSubmit = async (formData) => {
        setError('');
        setIsSubmitting(true);
        try {
            const dataToSave = {
                ...formData,
                updatedAt: serverTimestamp(),
            };

            if (isEditing) {
                const entryRef = doc(db, 'freeAccess', entry.id);
                await setDoc(entryRef, dataToSave, { merge: true });
            } else {
                dataToSave.guardId = user.uid;
                dataToSave.guardName = user.displayName || user.email;
                dataToSave.status = 'activo'; // 'activo' o 'finalizado'
                dataToSave.entryTime = serverTimestamp();
                dataToSave.createdAt = serverTimestamp();
                await addDoc(collection(db, 'freeAccess'), dataToSave);
            }
            onSave();
            onClose();
        } catch (err) {
            setError("Error al guardar el registro: " + err.message);
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={true} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Editar Registro' : 'Registrar Acceso Libre'}</DialogTitle>
                    <DialogDescription>
                        Ingresa los datos del proveedor o servicio que ingresa a áreas comunes.
                    </DialogDescription>
                </DialogHeader>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                        <div className="grid grid-cols-2 gap-4">
                            <FormField control={form.control} name="name" render={({ field }) => (
                                <FormItem><FormLabel>Nombre Completo *</FormLabel><FormControl><Input placeholder="Ej: Juan Pérez" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="company" render={({ field }) => (
                                <FormItem><FormLabel>Empresa *</FormLabel><FormControl><Input placeholder="Ej: CFE, Telmex, Contratista" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="identification" render={({ field }) => (
                                <FormItem><FormLabel>Identificación *</FormLabel><FormControl><Input placeholder="INE o Gafete Empresarial" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="phone" render={({ field }) => (
                                <FormItem><FormLabel>Teléfono</FormLabel><FormControl><Input type="tel" placeholder="Contacto (opcional)" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                        </div>
                        <FormField control={form.control} name="reason" render={({ field }) => (
                            <FormItem><FormLabel>Motivo de la Visita *</FormLabel><FormControl><Textarea placeholder="Ej: Mantenimiento a la bomba del pozo" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <div className="grid grid-cols-2 gap-4">
                            <FormField control={form.control} name="vehiclePlates" render={({ field }) => (
                                <FormItem><FormLabel>Placas (Opcional)</FormLabel><FormControl><Input placeholder="ABC-123" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="vehicleInfo" render={({ field }) => (
                                <FormItem><FormLabel>Vehículo (Opcional)</FormLabel><FormControl><Input placeholder="Ej: Camioneta Nissan Blanca" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                        </div>

                        {error && <p className="text-sm text-red-500 text-center">{error}</p>}

                        <DialogFooter className="pt-6">
                            <Button variant="outline" type="button" onClick={onClose}>Cancelar</Button>
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {isSubmitting ? 'Guardando...' : (isEditing ? 'Guardar Cambios' : 'Registrar Entrada')}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}