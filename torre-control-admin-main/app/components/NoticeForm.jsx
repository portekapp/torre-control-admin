"use client";
import { addDoc, collection, doc, setDoc, query, orderBy } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import React, { useEffect, useState } from 'react';
import { db, storage } from '../utils/firebaseClient';
// 1. IMPORTAR EL CONTEXTO Y EL HOOK DE COLECCIÓN
import { useAuth } from '@/app/contexts/AuthContext';
import { useCollection } from 'react-firebase-hooks/firestore';

// --- Importaciones de Shadcn UI y Lucide Icons ---
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"; // Importar Select
import { cn } from "@/lib/utils";
import { CalendarIcon, Loader2, Pin, PinOff } from 'lucide-react';
import moment from 'moment';

export default function NoticeForm({ notice, onClose }) {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    const [formData, setFormData] = useState({
        title: '', detail: '', fileUrl: '',
        publishDate: new Date(),
        expiryDate: null,
        isPinned: false,
        fraccionamientoId: '', // Nuevo campo
    });
    const [file, setFile] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const isEditing = !!notice;

    // 2. CARGAR FRACCIONAMIENTOS (Solo si es Super Admin)
    const [fraccionamientosSnapshot, loadingFraccionamientos] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    useEffect(() => {
        if (isEditing) {
            setFormData({
                title: notice.title || '',
                detail: notice.detail || '',
                fileUrl: notice.fileUrl || '',
                publishDate: notice.publishDate?.toDate() || new Date(),
                expiryDate: notice.expiryDate?.toDate() || null,
                isPinned: notice.isPinned || false,
                fraccionamientoId: notice.fraccionamientoId || '', // Cargar ID existente
            });
        } else {
            // Si es nuevo y es Admin Local, pre-asignar su ID
            if (!isSuperAdmin && user?.fraccionamientoId) {
                setFormData(prev => ({ ...prev, fraccionamientoId: user.fraccionamientoId }));
            }
        }
    }, [notice, isEditing, user, isSuperAdmin]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.title) { setError("El título es obligatorio."); return; }

        // Validación para Super Admin
        if (isSuperAdmin && !formData.fraccionamientoId) {
            setError("Como Super Admin, debes seleccionar el fraccionamiento.");
            return;
        }

        setIsSubmitting(true);
        try {
            let fileUrl = formData.fileUrl || '';
            if (file) {
                const storageRef = ref(storage, `notices/${Date.now()}_${file.name}`);
                await uploadBytes(storageRef, file);
                fileUrl = await getDownloadURL(storageRef);
            }

            // Asegurar que el fraccionamientoId correcto se guarde
            const finalFraccionamientoId = isSuperAdmin ? formData.fraccionamientoId : user.fraccionamientoId;

            const dataToSave = {
                ...formData,
                fileUrl,
                fraccionamientoId: finalFraccionamientoId,
                updatedAt: new Date()
            };

            if (isEditing) {
                await setDoc(doc(db, 'notices', notice.id), dataToSave, { merge: true });
            } else {
                dataToSave.createdAt = new Date();
                await addDoc(collection(db, 'notices'), dataToSave);
            }
            onClose();
        } catch (err) {
            setError("Error al guardar el aviso.");
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={true} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Editar Aviso' : 'Crear Nuevo Aviso'}</DialogTitle>
                    <DialogDescription>
                        Redacta y programa los comunicados para los residentes.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-6 py-4">

                    {/* Selector de Fraccionamiento (Solo Super Admin) */}
                    {isSuperAdmin && (
                        <div className="space-y-2">
                            <Label htmlFor="fraccionamiento">Fraccionamiento *</Label>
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
                    )}

                    <div className="flex items-center justify-between">
                        <Label htmlFor="isPinned" className="flex items-center gap-2 text-base font-semibold">
                            {formData.isPinned ? <Pin className="h-5 w-5 text-blue-600" /> : <PinOff className="h-5 w-5 text-gray-500" />}
                            Fijar Aviso
                        </Label>
                        <Switch id="isPinned" checked={formData.isPinned} onCheckedChange={(checked) => setFormData(p => ({ ...p, isPinned: checked }))} />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="title">Título *</Label>
                        <Input id="title" value={formData.title} onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))} placeholder="Ej: Mantenimiento de Alberca" />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="detail">Mensaje / Detalle</Label>
                        <Textarea id="detail" value={formData.detail} onChange={(e) => setFormData(p => ({ ...p, detail: e.target.value }))} placeholder="Escribe aquí el contenido completo del aviso..." rows={5} />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="file">Adjuntar Archivo (Opcional)</Label>
                        {formData.fileUrl && !file && <a href={formData.fileUrl} target="_blank" className="text-sm text-blue-600 underline block mb-2">Ver archivo actual</a>}
                        <Input id="file" type="file" onChange={(e) => setFile(e.target.files[0])} />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Fecha de Publicación</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !formData.publishDate && "text-muted-foreground")}>
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {formData.publishDate ? moment(formData.publishDate).format('LL') : <span>Selecciona una fecha</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={formData.publishDate} onSelect={(date) => setFormData(p => ({ ...p, publishDate: date }))} initialFocus /></PopoverContent>
                            </Popover>
                        </div>
                        <div className="space-y-2">
                            <Label>Fecha de Expiración (Opcional)</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !formData.expiryDate && "text-muted-foreground")}>
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {formData.expiryDate ? moment(formData.expiryDate).format('LL') : <span>Nunca expira</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={formData.expiryDate} onSelect={(date) => setFormData(p => ({ ...p, expiryDate: date }))} initialFocus /></PopoverContent>
                            </Popover>
                        </div>
                    </div>

                    {error && <p className="text-sm text-red-500 text-center">{error}</p>}
                </form>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancelar</Button>
                    <Button type="submit" onClick={handleSubmit} disabled={isSubmitting}>
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {isSubmitting ? 'Guardando...' : 'Guardar Aviso'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}