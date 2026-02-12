"use client";
import { addDoc, collection, doc, setDoc, query, orderBy } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { db } from '../utils/firebaseClient';
import { useAuth } from '@/app/contexts/AuthContext';
import { useCollection } from 'react-firebase-hooks/firestore';

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from 'lucide-react';

export default function RegulationForm({ regulation, onClose, onSave }) {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    const [formData, setFormData] = useState({
        code: '',
        title: '',
        description: '',
        category: 'Áreas Comunes',
        severity: 'Leve',
        fraccionamientoId: '', // Campo para el ID del fraccionamiento
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const isEditing = !!regulation;

    // Si es Super Admin, cargamos la lista de fraccionamientos para que pueda elegir
    const [fraccionamientosSnapshot, loadingFraccionamientos] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    useEffect(() => {
        if (isEditing) {
            setFormData(regulation);
        } else {
            // Si es nuevo registro y es Admin Local, asignamos su fraccionamiento automáticamente
            if (!isSuperAdmin && user?.fraccionamientoId) {
                setFormData(prev => ({ ...prev, fraccionamientoId: user.fraccionamientoId }));
            }
        }
    }, [regulation, isEditing, user, isSuperAdmin]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!formData.code || !formData.title || !formData.description) {
            setError("Código, título y descripción son obligatorios.");
            return;
        }

        // Validación de Fraccionamiento
        if (isSuperAdmin && !formData.fraccionamientoId) {
            setError("Como Super Admin, debes asignar un fraccionamiento a este reglamento.");
            return;
        }

        setIsSubmitting(true);
        try {
            const dataToSave = {
                ...formData,
                updatedAt: new Date(),
                // Aseguramos que el ID se guarde (ya sea seleccionado o automático)
                fraccionamientoId: isSuperAdmin ? formData.fraccionamientoId : user.fraccionamientoId
            };

            if (isEditing) {
                await setDoc(doc(db, 'regulations', regulation.id), dataToSave, { merge: true });
            } else {
                dataToSave.createdAt = new Date();
                await addDoc(collection(db, 'regulations'), dataToSave);
            }
            onSave();
            onClose();
        } catch (err) {
            setError("Error al guardar la falta.");
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={true} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[600px]">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Editar Falta al Reglamento' : 'Nueva Falta al Reglamento'}</DialogTitle>
                    <DialogDescription>
                        Define una regla o falta que pueda ser referenciada en las sanciones.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-4 py-4">

                    {/* Selector de Fraccionamiento (Solo para Super Admin) */}
                    {isSuperAdmin && (
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="fraccionamiento" className="text-right">Residencial *</Label>
                            <div className="col-span-3">
                                <Select
                                    value={formData.fraccionamientoId}
                                    onValueChange={(value) => setFormData(p => ({ ...p, fraccionamientoId: value }))}
                                    disabled={loadingFraccionamientos}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder={loadingFraccionamientos ? "Cargando..." : "Selecciona un fraccionamiento"} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {fraccionamientosSnapshot?.docs.map(doc => (
                                            <SelectItem key={doc.id} value={doc.id}>{doc.data().name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="code" className="text-right">Código *</Label>
                        <Input id="code" value={formData.code} onChange={(e) => setFormData(p => ({ ...p, code: e.target.value }))} className="col-span-3" placeholder="Ej: AC-01" />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="title" className="text-right">Título *</Label>
                        <Input id="title" value={formData.title} onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))} className="col-span-3" placeholder="Ej: Uso inadecuado de alberca" />
                    </div>
                    <div className="grid grid-cols-4 items-start gap-4">
                        <Label htmlFor="description" className="text-right pt-2">Descripción *</Label>
                        <Textarea id="description" value={formData.description} onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))} className="col-span-3" placeholder="Detalla la regla o falta..." />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="category" className="text-right">Categoría</Label>
                        <Select value={formData.category} onValueChange={(value) => setFormData(p => ({ ...p, category: value }))}>
                            <SelectTrigger className="col-span-3"><SelectValue placeholder="Selecciona una categoría" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Áreas Comunes">Áreas Comunes</SelectItem>
                                <SelectItem value="Vehículos">Vehículos</SelectItem>
                                <SelectItem value="Mascotas">Mascotas</SelectItem>
                                <SelectItem value="Ruido y Conducta">Ruido y Conducta</SelectItem>
                                <SelectItem value="Residuos">Residuos</SelectItem>
                                <SelectItem value="General">General</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="severity" className="text-right">Gravedad</Label>
                        <Select value={formData.severity} onValueChange={(value) => setFormData(p => ({ ...p, severity: value }))}>
                            <SelectTrigger className="col-span-3"><SelectValue placeholder="Selecciona la gravedad" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Leve">Leve</SelectItem>
                                <SelectItem value="Moderada">Moderada</SelectItem>
                                <SelectItem value="Grave">Grave</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    {error && <p className="col-span-4 text-sm text-red-500 text-center">{error}</p>}
                </form>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancelar</Button>
                    <Button type="submit" onClick={handleSubmit} disabled={isSubmitting}>
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {isSubmitting ? 'Guardando...' : 'Guardar'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}