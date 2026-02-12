"use client";
import { addDoc, collection, doc, setDoc, query, orderBy } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { db } from '../utils/firebaseClient';
// 1. IMPORTAR CONTEXTO Y HOOKS
import { useAuth } from '@/app/contexts/AuthContext';
import { useCollection } from 'react-firebase-hooks/firestore';

// --- Importaciones de Shadcn UI ---
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Loader2, PlusCircle, Trash2 } from 'lucide-react'; // Iconos

export default function PropertyForm({ property, onClose }) {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    const [formData, setFormData] = useState({
        propertyIdentifier: '',
        address: '',
        type: 'Casa',
        fraccionamientoId: '' // Nuevo campo
    });
    const [vehicles, setVehicles] = useState([{ plate: '', model: '' }]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const isEditing = !!property;

    // 2. CARGAR FRACCIONAMIENTOS (Solo si es Super Admin)
    const [fraccionamientosSnapshot, loadingFraccionamientos] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    useEffect(() => {
        if (isEditing) {
            setFormData({
                propertyIdentifier: property.propertyIdentifier || '',
                address: property.address || '',
                type: property.type || 'Casa',
                fraccionamientoId: property.fraccionamientoId || '',
            });
            setVehicles(property.vehicles && property.vehicles.length > 0 ? property.vehicles : [{ plate: '', model: '' }]);
        } else {
            // Si es nuevo y es Admin Local, pre-asignar su ID
            if (!isSuperAdmin && user?.fraccionamientoId) {
                setFormData(prev => ({ ...prev, fraccionamientoId: user.fraccionamientoId }));
            }
        }
    }, [property, isEditing, user, isSuperAdmin]);

    const handleVehicleChange = (index, event) => {
        const newVehicles = [...vehicles];
        newVehicles[index][event.target.name] = event.target.value;
        setVehicles(newVehicles);
    };

    const addVehicleField = () => setVehicles([...vehicles, { plate: '', model: '' }]);
    const removeVehicleField = (index) => setVehicles(vehicles.filter((_, i) => i !== index));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!formData.address) {
            setError("La dirección es un campo obligatorio.");
            return;
        }

        // Validación para Super Admin
        if (isSuperAdmin && !formData.fraccionamientoId) {
            setError("Como Super Admin, debes seleccionar el fraccionamiento.");
            return;
        }

        setIsSubmitting(true);
        try {
            // Filtrar vehículos vacíos antes de guardar
            const validVehicles = vehicles.filter(v => v.plate.trim() !== '' || v.model.trim() !== '');

            // Asegurar que el fraccionamientoId correcto se guarde
            const finalFraccionamientoId = isSuperAdmin ? formData.fraccionamientoId : user.fraccionamientoId;

            const dataToSave = {
                ...formData,
                vehicles: validVehicles,
                fraccionamientoId: finalFraccionamientoId
            };

            if (isEditing) {
                await setDoc(doc(db, 'properties', property.id), dataToSave, { merge: true });
            } else {
                // Agregar fecha de creación si es nuevo
                dataToSave.createdAt = new Date();
                await addDoc(collection(db, 'properties'), dataToSave);
            }
            onClose();
        } catch (err) {
            setError("Error al guardar la propiedad. Inténtalo de nuevo.");
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={true} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[650px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Editar Propiedad' : 'Nueva Propiedad'}</DialogTitle>
                    <DialogDescription>
                        Ingresa los detalles de la propiedad y los vehículos asociados.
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

                    {/* Campos de la propiedad */}
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="address" className="text-right">Dirección *</Label>
                        <Input id="address" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} className="col-span-3" placeholder="Ej: Calle Sauce 123" />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="type" className="text-right">Tipo</Label>
                        <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                            <SelectTrigger className="col-span-3">
                                <SelectValue placeholder="Selecciona un tipo" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Casa">Casa</SelectItem>
                                <SelectItem value="Departamento">Departamento</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <Separator className="my-4" />

                    {/* Gestión de Vehículos */}
                    <div className="space-y-4">
                        <h4 className="font-medium leading-none">Vehículos Asociados</h4>
                        {vehicles.map((vehicle, index) => (
                            <div key={index} className="flex items-center gap-2">
                                <Input name="plate" value={vehicle.plate} onChange={(e) => handleVehicleChange(index, e)} placeholder={`Placa #${index + 1}`} />
                                <Input name="model" value={vehicle.model} onChange={(e) => handleVehicleChange(index, e)} placeholder={`Modelo/Marca #${index + 1}`} />
                                <Button type="button" variant="ghost" size="icon" onClick={() => removeVehicleField(index)} disabled={vehicles.length <= 1}>
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}
                        <Button type="button" variant="outline" size="sm" onClick={addVehicleField} className="mt-2">
                            <PlusCircle className="mr-2 h-4 w-4" /> Añadir Vehículo
                        </Button>
                    </div>

                    {error && <p className="text-sm text-red-500 text-center">{error}</p>}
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