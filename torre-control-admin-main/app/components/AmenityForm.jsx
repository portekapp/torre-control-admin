"use client";
import { addDoc, collection, doc, setDoc, query, orderBy } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import React, { useEffect, useState } from 'react';
import { db, storage } from '../utils/firebaseClient';

// 1. IMPORTAR CONTEXTO Y HOOKS
import { useAuth } from '@/app/contexts/AuthContext';
import { useCollection } from 'react-firebase-hooks/firestore';

// --- Importaciones de Shadcn UI y Lucide Icons ---
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Minus, Plus } from 'lucide-react';

export default function AmenityForm({ amenity, onClose }) {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    // 2. CARGAR FRACCIONAMIENTOS (Solo si es Super Admin)
    const [fraccionamientosSnapshot, loadingFraccionamientos] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    const [formData, setFormData] = useState({
        name: '',
        imageUrl: '',
        fraccionamientoId: '', // Nuevo campo para el ID del fraccionamiento
        rules: {
            durationSlotMinutes: 60,
            maxSlotsPerDay: 1,
            maxAdvanceDays: 7
        }
    });
    const [imageFile, setImageFile] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const isEditing = !!amenity;

    useEffect(() => {
        if (isEditing) {
            setFormData({
                name: amenity.name || '',
                imageUrl: amenity.imageUrl || '',
                fraccionamientoId: amenity.fraccionamientoId || '', // Cargar ID existente si se edita
                rules: {
                    durationSlotMinutes: amenity.rules?.durationSlotMinutes || 60,
                    maxSlotsPerDay: amenity.rules?.maxSlotsPerDay || amenity.rules?.hoursPerDay || 1,
                    maxAdvanceDays: amenity.rules?.maxAdvanceDays || 7
                },
            });
        } else {
            // Si es nuevo y es Admin Local, pre-asignar su ID automáticamente
            if (!isSuperAdmin && user?.fraccionamientoId) {
                setFormData(prev => ({ ...prev, fraccionamientoId: user.fraccionamientoId }));
            }
        }
    }, [amenity, isEditing, user, isSuperAdmin]);

    const handleImageChange = (e) => {
        if (e.target.files[0]) {
            setImageFile(e.target.files[0]);
        }
    };

    const handleRuleChange = (field, amount) => {
        setFormData(prev => {
            const currentRules = { ...prev.rules };
            let newValue = (currentRules[field] || 0) + amount;
            newValue = Math.max(1, newValue); // Mínimo 1

            if (field === 'maxSlotsPerDay') {
                const maxPossibleSlots = Math.floor((24 * 60) / currentRules.durationSlotMinutes);
                newValue = Math.min(newValue, maxPossibleSlots);
            }

            return {
                ...prev,
                rules: {
                    ...currentRules,
                    [field]: newValue
                }
            };
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!formData.name.trim()) {
            setError("El nombre de la amenidad es obligatorio.");
            return;
        }

        // Validación para Super Admin
        if (isSuperAdmin && !formData.fraccionamientoId) {
            setError("Como Super Admin, debes seleccionar el fraccionamiento.");
            return;
        }

        setIsSubmitting(true);

        try {
            let imageUrl = formData.imageUrl || '';
            if (imageFile) {
                const storageRef = ref(storage, `amenities/${Date.now()}_${imageFile.name}`);
                await uploadBytes(storageRef, imageFile);
                imageUrl = await getDownloadURL(storageRef);
            }

            // Asegurar que el fraccionamientoId correcto se guarde
            const finalFraccionamientoId = isSuperAdmin ? formData.fraccionamientoId : user.fraccionamientoId;

            const dataToSave = {
                ...formData,
                imageUrl,
                fraccionamientoId: finalFraccionamientoId
            };

            if (isEditing) {
                await setDoc(doc(db, 'amenities', amenity.id), dataToSave, { merge: true });
            } else {
                // Agregar fecha de creación si es nuevo
                dataToSave.createdAt = new Date();
                await addDoc(collection(db, 'amenities'), dataToSave);
            }
            onClose();
        } catch (err) {
            setError("Error al guardar la amenidad.");
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={true} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Editar Amenidad' : 'Nueva Amenidad'}</DialogTitle>
                    <DialogDescription>
                        Define el nombre, foto y reglas de reservación para esta amenidad.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="grid gap-6 py-4">

                    {/* Selector de Fraccionamiento (Solo Super Admin) */}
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

                    {/* Campos de la amenidad */}
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="name" className="text-right">Nombre *</Label>
                        <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="col-span-3" placeholder="Ej: Cancha de Pádel" />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="imageUrl" className="text-right">Foto</Label>
                        <div className="col-span-3 flex items-center gap-4">
                            <Avatar>
                                <AvatarImage src={formData.imageUrl} alt={formData.name} className="object-cover" />
                                <AvatarFallback>{formData.name?.substring(0, 2).toUpperCase() || 'AM'}</AvatarFallback>
                            </Avatar>
                            <Input id="imageUrl" type="file" accept="image/*" onChange={handleImageChange} className="flex-1" />
                        </div>
                    </div>

                    <Separator className="my-4" />

                    <h4 className="font-medium leading-none text-center">Reglas de Reservación</h4>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="durationSlotMinutes" className="text-right">Duración de Reserva</Label>
                        <Select
                            value={String(formData.rules.durationSlotMinutes)}
                            onValueChange={(value) => setFormData(p => ({ ...p, rules: { ...p.rules, durationSlotMinutes: parseInt(value) } }))}
                        >
                            <SelectTrigger className="col-span-3">
                                <SelectValue placeholder="Selecciona la duración" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="30">30 minutos</SelectItem>
                                <SelectItem value="60">1 hora</SelectItem>
                                <SelectItem value="90">1 hora y 30 minutos</SelectItem>
                                <SelectItem value="120">2 horas</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="maxSlotsPerDay" className="text-right">Máx. Reservas / Día</Label>
                        <div className="col-span-3 flex items-center gap-2">
                            <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => handleRuleChange('maxSlotsPerDay', -1)}>
                                <Minus className="h-4 w-4" />
                            </Button>
                            <Input id="maxSlotsPerDay" type="number" value={formData.rules.maxSlotsPerDay} className="w-16 text-center" readOnly />
                            <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => handleRuleChange('maxSlotsPerDay', 1)}>
                                <Plus className="h-4 w-4" />
                            </Button>
                            <span className="text-sm text-gray-500">por colono</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="maxAdvanceDays" className="text-right">Anticipación</Label>
                        <div className="col-span-3 flex items-center gap-2">
                            <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => handleRuleChange('maxAdvanceDays', -1)}>
                                <Minus className="h-4 w-4" />
                            </Button>
                            <Input id="maxAdvanceDays" type="number" value={formData.rules.maxAdvanceDays} className="w-16 text-center" readOnly />
                            <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => handleRuleChange('maxAdvanceDays', 1)}>
                                <Plus className="h-4 w-4" />
                            </Button>
                            <span className="text-sm text-gray-500">días máx.</span>
                        </div>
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