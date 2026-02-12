"use client";
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, runTransaction, query, where } from 'firebase/firestore'; // Quitamos orderBy de aquí
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { useCollection } from 'react-firebase-hooks/firestore';
import { QRCodeCanvas } from 'qrcode.react';
import { auth, db, storage } from '../utils/firebaseClient';
// 1. IMPORTAMOS EL CONTEXTO
import { useAuth } from '@/app/contexts/AuthContext';

// --- Importaciones de Shadcn UI y Lucide Icons ---
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, X, ChevronsUpDown, Camera, Upload, AlertCircle, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const DAYS_OF_WEEK = [
    { id: 1, label: 'L' }, { id: 2, label: 'M' }, { id: 3, label: 'M' },
    { id: 4, label: 'J' }, { id: 5, label: 'V' }, { id: 6, label: 'S' }, { id: 0, label: 'D' }
];

// --- COMPONENTE DE MODAL PARA LA CÁMARA WEB ---
const WebcamModal = ({ isOpen, onClose, onCapture }) => {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const [stream, setStream] = useState(null);

    useEffect(() => {
        if (isOpen) {
            startWebcam();
        } else {
            stopWebcam();
        }
        return () => stopWebcam();
    }, [isOpen]);

    const startWebcam = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            setStream(stream);
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
        } catch (err) {
            console.error("Error al acceder a la cámara:", err);
            alert("No se pudo acceder a la cámara. Asegúrate de tener permisos.");
            onClose();
        }
    };

    const stopWebcam = () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
    };

    const handleCapture = () => {
        if (videoRef.current && canvasRef.current) {
            const canvas = canvasRef.current;
            const video = videoRef.current;
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            canvas.getContext('2d').drawImage(video, 0, 0, video.videoWidth, video.videoHeight);

            canvas.toBlob((blob) => {
                const file = new File([blob], `worker_photo_${Date.now()}.jpg`, { type: 'image/jpeg' });
                onCapture(file);
                onClose();
            }, 'image/jpeg');
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[600px]">
                <DialogHeader>
                    <DialogTitle>Tomar Foto</DialogTitle>
                    <DialogDescription>Alinea al trabajador en el cuadro y presiona "Capturar".</DialogDescription>
                </DialogHeader>
                <div className="flex justify-center bg-black rounded-md overflow-hidden h-[300px]">
                    <video ref={videoRef} autoPlay playsInline className="h-full w-auto object-cover" />
                    <canvas ref={canvasRef} style={{ display: 'none' }} />
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancelar</Button>
                    <Button onClick={handleCapture}>
                        <Camera className="mr-2 h-4 w-4" /> Capturar
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default function UserForm({ user: editingUser, onClose, onSave }) {
    const { user: currentUser } = useAuth();
    const isSuperAdmin = currentUser?.role === 'admin';

    const [formData, setFormData] = useState({
        name: '', email: '', role: 'colono', propertyIds: [],
        fraccionamientoId: '',
        jobTitle: '', phone: '', photoUrl: '',
        notes: '',
        freeAccess: false,
        recurringSchedule: { days: [], startTime: '08:00', endTime: '18:00' }
    });
    const [password, setPassword] = useState('');
    const [photoFile, setPhotoFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);

    // Estados de UI y Errores
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [generalError, setGeneralError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [webcamOpen, setWebcamOpen] = useState(false);

    const isEditing = !!editingUser;

    // --- 3. CARGAR COLECCIONES ---
    // Cargamos fraccionamientos solo si es super admin para llenar el select
    const [fraccionamientosSnapshot] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos')) : null // Quitamos orderBy por seguridad de índices
    );

    // Ordenar fraccionamientos en cliente
    const fraccionamientosList = useMemo(() => {
        if (!fraccionamientosSnapshot) return [];
        return fraccionamientosSnapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [fraccionamientosSnapshot]);

    // --- 4. CARGAR PROPIEDADES (CORREGIDO) ---
    // Quitamos orderBy('address') para evitar el error de índice compuesto faltante.
    const propertiesQuery = useMemo(() => {
        if (!formData.fraccionamientoId) return null;
        return query(
            collection(db, 'properties'),
            where('fraccionamientoId', '==', formData.fraccionamientoId)
        );
    }, [formData.fraccionamientoId]);

    const [propertiesSnapshot, loadingProperties] = useCollection(propertiesQuery);

    // Ordenar propiedades en cliente para el selector
    const propertiesList = useMemo(() => {
        if (!propertiesSnapshot) return [];
        return propertiesSnapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() }))
            .sort((a, b) => a.address.localeCompare(b.address));
    }, [propertiesSnapshot]);

    const qrRef = useRef(null);
    const fileInputRef = useRef(null);

    // INICIALIZACIÓN DE DATOS
    useEffect(() => {
        if (isEditing && editingUser) {
            setFormData({
                name: editingUser.name || '',
                email: editingUser.email || '',
                role: editingUser.role || 'colono',
                propertyIds: editingUser.propertyIds || [],
                fraccionamientoId: editingUser.fraccionamientoId || '',
                jobTitle: editingUser.jobTitle || '',
                phone: editingUser.phone || '',
                photoUrl: editingUser.photoUrl || '',
                notes: editingUser.notes || '',
                freeAccess: editingUser.freeAccess || false,
                recurringSchedule: editingUser.recurringSchedule || { days: [], startTime: '08:00', endTime: '18:00' }
            });
            setPreviewUrl(null);
            setPhotoFile(null);
        } else if (!isSuperAdmin && currentUser?.fraccionamientoId) {
            // SI ES ADMIN LOCAL: Asignar automáticamente su fraccionamiento al inicio
            setFormData(prev => ({ ...prev, fraccionamientoId: currentUser.fraccionamientoId }));
        }
    }, [editingUser, isEditing, currentUser, isSuperAdmin]);

    // --- MANEJO DE INPUTS ---
    const handleInputChange = (field, value) => {
        let newValue = value;

        if (field === 'phone') {
            newValue = value.replace(/[^0-9]/g, '');
            if (newValue.length > 10) return;
        }

        // Si cambiamos de fraccionamiento (Super Admin), limpiamos las propiedades seleccionadas
        if (field === 'fraccionamientoId') {
            setFormData(prev => ({ ...prev, [field]: newValue, propertyIds: [] }));
        } else {
            setFormData(prev => ({ ...prev, [field]: newValue }));
        }

        if (fieldErrors[field]) {
            setFieldErrors(prev => ({ ...prev, [field]: null }));
        }
    };

    const handlePhotoChange = (e) => {
        if (e.target.files[0]) {
            const file = e.target.files[0];
            setPhotoFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleWebcamCapture = (file) => {
        setPhotoFile(file);
        setPreviewUrl(URL.createObjectURL(file));
    };

    const handlePropertySelect = (propertyId) => {
        setFormData(prev => ({
            ...prev,
            propertyIds: prev.propertyIds.includes(propertyId)
                ? prev.propertyIds.filter(id => id !== propertyId)
                : [...prev.propertyIds, propertyId]
        }));
        if (fieldErrors.propertyIds) setFieldErrors(prev => ({ ...prev, propertyIds: null }));
    };

    const handleDayToggle = (dayId) => {
        setFormData(prev => {
            const newDays = [...prev.recurringSchedule.days];
            if (newDays.includes(dayId)) {
                return { ...prev, recurringSchedule: { ...prev.recurringSchedule, days: newDays.filter(d => d !== dayId) } };
            } else {
                newDays.push(dayId);
                return { ...prev, recurringSchedule: { ...prev.recurringSchedule, days: newDays } };
            }
        });
    };

    // --- VALIDACIÓN ---
    const validateForm = () => {
        const errors = {};

        if (!formData.name.trim()) errors.name = "El nombre es obligatorio.";
        if (!formData.fraccionamientoId) errors.fraccionamientoId = "Debes asignar un fraccionamiento.";

        if (formData.role === 'colono') {
            if (!formData.phone.trim()) errors.phone = "El teléfono es obligatorio para colonos.";
            else if (formData.phone.length < 10) errors.phone = "El teléfono debe tener 10 dígitos.";

            if (formData.propertyIds.length === 0) errors.propertyIds = "Debe asignar al menos una propiedad.";
        }

        if (formData.role === 'trabajador') {
            if (!formData.jobTitle.trim()) errors.jobTitle = "El puesto es obligatorio.";
        }

        if (formData.role !== 'trabajador') {
            if (!formData.email.trim()) errors.email = "El email es obligatorio.";
            else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errors.email = "Formato de email inválido.";

            if (!isEditing) {
                if (!password) errors.password = "La contraseña es obligatoria.";
                else if (password.length < 6) errors.password = "Mínimo 6 caracteres.";
            }
        }

        setFieldErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setGeneralError('');

        if (!validateForm()) return;

        setIsSubmitting(true);

        try {
            let photoUrl = formData.photoUrl || '';
            if (photoFile) {
                const storageRef = ref(storage, `worker_photos/${Date.now()}_${formData.name}`);
                await uploadBytes(storageRef, photoFile);
                photoUrl = await getDownloadURL(storageRef);
            }

            let userId = isEditing ? editingUser.id : null;
            let userEmail = formData.email;

            // 1. CREAR USUARIO EN AUTH (Fuera de transacción)
            if (!isEditing) {
                let userPassword = password;
                if (formData.role === 'trabajador') {
                    const safeName = formData.name.replace(/\s+/g, '.').toLowerCase();
                    userEmail = `worker-${safeName}-${Date.now()}@worker.local`;
                    userPassword = `Pass_${Date.now()}_${Math.random().toString(36).slice(-8)}`;
                }

                try {
                    const userCredential = await createUserWithEmailAndPassword(auth, userEmail, userPassword);
                    userId = userCredential.user.uid;
                } catch (authError) {
                    if (authError.code === 'auth/email-already-in-use') {
                        throw new Error('El correo electrónico ya está registrado.');
                    } else {
                        throw authError;
                    }
                }
            }

            // 2. TRANSACCIÓN FIRESTORE
            await runTransaction(db, async (transaction) => {
                const userRef = doc(db, 'users', userId);

                let dataToSave = {
                    name: formData.name,
                    email: userEmail,
                    role: formData.role,
                    phone: formData.phone || '',
                    fraccionamientoId: formData.fraccionamientoId,
                };

                if (formData.role === 'colono') {
                    const originalPropertyIds = isEditing ? editingUser.propertyIds || [] : [];
                    const newPropertyIds = formData.propertyIds || [];
                    const propertiesToAdd = newPropertyIds.filter(id => !originalPropertyIds.includes(id));
                    const propertiesToRemove = originalPropertyIds.filter(id => !newPropertyIds.includes(id));

                    // Actualizar Propiedades
                    for (const propId of propertiesToAdd) {
                        const propRef = doc(db, 'properties', propId);
                        const propDoc = await transaction.get(propRef);
                        if (propDoc.exists()) {
                            const owners = propDoc.data().owners || [];
                            transaction.update(propRef, { owners: [...owners, { id: userId, name: formData.name }] });
                        }
                    }
                    for (const propId of propertiesToRemove) {
                        const propRef = doc(db, 'properties', propId);
                        const propDoc = await transaction.get(propRef);
                        if (propDoc.exists()) {
                            const owners = propDoc.data().owners || [];
                            const newOwners = owners.filter(owner => owner.id !== userId);
                            transaction.update(propRef, { owners: newOwners });
                        }
                    }

                    // Obtener direcciones de propiedades desde la lista cargada (propertiesList)
                    // Buscamos en la lista local que ya tenemos en memoria
                    const houseNumbers = newPropertyIds.map(id => {
                        const propData = propertiesList.find(p => p.id === id);
                        return propData?.address || '';
                    });
                    dataToSave.propertyIds = newPropertyIds;
                    dataToSave.houseNumbers = houseNumbers;

                } else if (formData.role === 'trabajador') {
                    dataToSave = {
                        ...dataToSave,
                        jobTitle: formData.jobTitle,
                        photoUrl: photoUrl,
                        notes: formData.notes || '',
                        freeAccess: formData.freeAccess,
                        recurringSchedule: formData.freeAccess ? null : formData.recurringSchedule,
                        propertyIds: [],
                        houseNumbers: []
                    };
                } else {
                    dataToSave.propertyIds = [];
                    dataToSave.houseNumbers = [];
                }

                transaction.set(userRef, dataToSave, { merge: true });
            });

            onSave();
            onClose();
        } catch (error) {
            console.error("Error en submit:", error);
            setGeneralError(error.message || 'Ocurrió un error al guardar.');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Funciones QR
    const handleDownloadQR = () => {
        const canvas = qrRef.current.querySelector('canvas');
        if (canvas) {
            const pngUrl = canvas.toDataURL("image/png").replace("image/png", "image/octet-stream");
            const downloadLink = document.createElement("a");
            downloadLink.href = pngUrl;
            downloadLink.download = `qr_${formData.name.replace(/ /g, '_')}.png`;
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
        }
    };

    const handlePrintQR = () => {
        const qrCanvas = qrRef.current.querySelector('canvas');
        if (qrCanvas) {
            const win = window.open('');
            win.document.write(`<img src="${qrCanvas.toDataURL()}" onload="window.print();window.close()" />`);
            win.document.close();
        }
    };

    return (
        <Dialog open={true} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Editar Usuario' : 'Crear Nuevo Usuario'}</DialogTitle>
                    <DialogDescription>Ingresa los datos requeridos. Los campos con * son obligatorios.</DialogDescription>
                </DialogHeader>

                {generalError && (
                    <Alert variant="destructive" className="mb-4">
                        <AlertCircle className="h-4 w-4" />
                        <AlertTitle>Error</AlertTitle>
                        <AlertDescription>{generalError}</AlertDescription>
                    </Alert>
                )}

                <form onSubmit={handleSubmit} className="grid gap-4 py-4">

                    {/* SELECTOR DE FRACCIONAMIENTO (VISIBLE SOLO PARA SUPER ADMIN) */}
                    {isSuperAdmin && (
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="fraccionamiento" className="text-right flex items-center justify-end gap-2 text-blue-900 font-bold">
                                <Building2 className="h-4 w-4" /> Fraccionamiento *
                            </Label>
                            <div className="col-span-3">
                                <Select value={formData.fraccionamientoId} onValueChange={(value) => handleInputChange('fraccionamientoId', value)}>
                                    <SelectTrigger className={fieldErrors.fraccionamientoId ? "border-red-500" : ""}>
                                        <SelectValue placeholder="Asignar a..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {fraccionamientosList.map(doc => (
                                            <SelectItem key={doc.id} value={doc.id}>{doc.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {fieldErrors.fraccionamientoId && <p className="text-xs text-red-500 mt-1">{fieldErrors.fraccionamientoId}</p>}
                            </div>
                        </div>
                    )}

                    {/* NOMBRE */}
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="name" className="text-right">Nombre *</Label>
                        <div className="col-span-3">
                            <Input
                                id="name"
                                value={formData.name}
                                onChange={(e) => handleInputChange('name', e.target.value)}
                                placeholder="Nombre completo"
                                className={fieldErrors.name ? "border-red-500" : ""}
                            />
                            {fieldErrors.name && <p className="text-xs text-red-500 mt-1">{fieldErrors.name}</p>}
                        </div>
                    </div>

                    {/* EMAIL Y PASSWORD (Ocultos para Trabajadores) */}
                    {formData.role !== 'trabajador' && (
                        <>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="email" className="text-right">Email *</Label>
                                <div className="col-span-3">
                                    <Input
                                        id="email"
                                        type="email"
                                        value={formData.email}
                                        onChange={(e) => handleInputChange('email', e.target.value)}
                                        placeholder="correo@ejemplo.com"
                                        disabled={isEditing}
                                        className={fieldErrors.email ? "border-red-500" : ""}
                                    />
                                    {fieldErrors.email && <p className="text-xs text-red-500 mt-1">{fieldErrors.email}</p>}
                                </div>
                            </div>
                            {!isEditing && (
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="password" className="text-right">Contraseña *</Label>
                                    <div className="col-span-3">
                                        <Input
                                            id="password"
                                            type="password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="••••••••"
                                            className={fieldErrors.password ? "border-red-500" : ""}
                                        />
                                        {fieldErrors.password && <p className="text-xs text-red-500 mt-1">{fieldErrors.password}</p>}
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    {/* ROL */}
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="role" className="text-right">Rol *</Label>
                        <Select value={formData.role} onValueChange={(value) => handleInputChange('role', value)}>
                            <SelectTrigger className="col-span-3">
                                <SelectValue placeholder="Selecciona un rol" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="colono">Colono</SelectItem>
                                <SelectItem value="guardia">Guardia</SelectItem>
                                <SelectItem value="admin">Administrador</SelectItem>
                                <SelectItem value="trabajador">Trabajador</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {/* SECCIÓN COLONO - ASIGNACIÓN DE PROPIEDADES */}
                    {formData.role === 'colono' && (
                        <>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="phone" className="text-right">Teléfono *</Label>
                                <div className="col-span-3">
                                    <Input
                                        id="phone"
                                        value={formData.phone || ''}
                                        onChange={(e) => handleInputChange('phone', e.target.value)}
                                        placeholder="10 dígitos"
                                        maxLength={10}
                                        inputMode="numeric"
                                        className={fieldErrors.phone ? "border-red-500" : ""}
                                    />
                                    {fieldErrors.phone && <p className="text-xs text-red-500 mt-1">{fieldErrors.phone}</p>}
                                </div>
                            </div>

                            <Separator className="my-4" />

                            <div className="grid grid-cols-4 items-start gap-4">
                                <Label className="text-right pt-2">Propiedades *</Label>
                                <div className="col-span-3 space-y-2">
                                    {/* Muestra mensaje si no hay fraccionamiento seleccionado o si carga propiedades */}
                                    {!formData.fraccionamientoId ? (
                                        <p className="text-sm text-yellow-600 bg-yellow-50 p-2 rounded">
                                            {isSuperAdmin ? "Debes asignar un fraccionamiento arriba para ver las propiedades." : "Cargando configuración de tu fraccionamiento..."}
                                        </p>
                                    ) : loadingProperties ? (
                                        <p className="text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin inline mr-2" />Cargando propiedades...</p>
                                    ) : (
                                        <Popover>
                                            <PopoverTrigger asChild>
                                                <Button variant="outline" className={cn("w-full justify-between", fieldErrors.propertyIds && "border-red-500")}>
                                                    {formData.propertyIds.length > 0 ? `${formData.propertyIds.length} propiedades sel...` : "Seleccionar propiedades..."}
                                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                </Button>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-[350px] p-0">
                                                <Command>
                                                    <CommandInput placeholder="Buscar propiedad..." />
                                                    <CommandList>
                                                        <CommandEmpty>No se encontraron propiedades en este fraccionamiento.</CommandEmpty>
                                                        <CommandGroup>
                                                            {propertiesList.map(prop => (
                                                                <CommandItem key={prop.id} value={prop.address} onSelect={() => handlePropertySelect(prop.id)}>
                                                                    {prop.address}
                                                                </CommandItem>
                                                            ))}
                                                        </CommandGroup>
                                                    </CommandList>
                                                </Command>
                                            </PopoverContent>
                                        </Popover>
                                    )}

                                    {fieldErrors.propertyIds && <p className="text-xs text-red-500">{fieldErrors.propertyIds}</p>}

                                    <div className="flex flex-wrap gap-2">
                                        {propertiesList.length > 0 && formData.propertyIds.map(id => {
                                            const propDoc = propertiesList.find(p => p.id === id);
                                            // Solo mostrar si la propiedad pertenece a la lista cargada
                                            if (!propDoc) return null;
                                            return (
                                                <Badge key={id} variant="secondary" className="flex items-center gap-1">
                                                    {propDoc.address}
                                                    <button type="button" onClick={() => handlePropertySelect(id)} className="rounded-full hover:bg-muted-foreground/20"><X className="h-3 w-3" /></button>
                                                </Badge>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {/* SECCIÓN TRABAJADOR */}
                    {formData.role === 'trabajador' && (
                        <>
                            <Separator className="my-4" />
                            <DialogDescription className="text-center">Información del Trabajador</DialogDescription>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="jobTitle" className="text-right">Puesto *</Label>
                                <div className="col-span-3">
                                    <Input
                                        id="jobTitle"
                                        value={formData.jobTitle || ''}
                                        onChange={(e) => handleInputChange('jobTitle', e.target.value)}
                                        placeholder="Ej: Jardinería"
                                        className={fieldErrors.jobTitle ? "border-red-500" : ""}
                                    />
                                    {fieldErrors.jobTitle && <p className="text-xs text-red-500 mt-1">{fieldErrors.jobTitle}</p>}
                                </div>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="phone" className="text-right">Teléfono</Label>
                                <Input id="phone" value={formData.phone || ''} onChange={(e) => handleInputChange('phone', e.target.value)} className="col-span-3" placeholder="10 dígitos (opcional)" maxLength={10} inputMode="numeric" />
                            </div>
                            <div className="grid grid-cols-4 items-start gap-4">
                                <Label htmlFor="notes" className="text-right pt-2">Observaciones</Label>
                                <Textarea id="notes" value={formData.notes || ''} onChange={(e) => handleInputChange('notes', e.target.value)} className="col-span-3" placeholder="Notas..." />
                            </div>

                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">Foto</Label>
                                <div className="col-span-3 flex flex-col gap-2">
                                    <div className="flex items-center gap-4">
                                        <Avatar className="h-16 w-16">
                                            <AvatarImage src={previewUrl || formData.photoUrl} className="object-cover" />
                                            <AvatarFallback>{formData.name?.substring(0, 2).toUpperCase()}</AvatarFallback>
                                        </Avatar>
                                        <div className="flex gap-2">
                                            <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current.click()}><Upload className="mr-2 h-4 w-4" /> Subir</Button>
                                            <Button type="button" variant="outline" size="sm" onClick={() => setWebcamOpen(true)}><Camera className="mr-2 h-4 w-4" /> Cámara</Button>
                                        </div>
                                        <Input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
                                    </div>
                                </div>
                            </div>

                            <Separator className="my-4" />
                            <DialogDescription className="text-center">Horario de Acceso</DialogDescription>

                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">Acceso Libre (24/7)</Label>
                                <Switch checked={formData.freeAccess} onCheckedChange={(checked) => setFormData(p => ({ ...p, freeAccess: checked }))} />
                            </div>

                            <div className={cn("space-y-4 transition-opacity", formData.freeAccess && "opacity-50 pointer-events-none")}>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label className="text-right">Días</Label>
                                    <div className="col-span-3 flex flex-wrap gap-1">
                                        {DAYS_OF_WEEK.map((day) => (
                                            <Button
                                                type="button"
                                                key={day.id}
                                                variant={formData.recurringSchedule.days.includes(day.id) ? "default" : "outline"}
                                                size="sm"
                                                className="h-8 w-8 p-0"
                                                onClick={() => handleDayToggle(day.id)}
                                            >
                                                {day.label}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label className="text-right">Horario</Label>
                                    <div className="col-span-3 flex items-center gap-2">
                                        <Input type="time" value={formData.recurringSchedule.startTime} onChange={(e) => setFormData(p => ({ ...p, recurringSchedule: { ...p.recurringSchedule, startTime: e.target.value } }))} />
                                        <span>-</span>
                                        <Input type="time" value={formData.recurringSchedule.endTime} onChange={(e) => setFormData(p => ({ ...p, recurringSchedule: { ...p.recurringSchedule, endTime: e.target.value } }))} />
                                    </div>
                                </div>
                            </div>

                            {isEditing && user.id && (
                                <div className="mt-6 flex flex-col items-center space-y-2 p-4 bg-slate-50 rounded-lg border">
                                    <Label className="font-semibold text-slate-700">Código QR de Acceso</Label>
                                    <div ref={qrRef} className="bg-white p-2 rounded shadow-sm">
                                        <QRCodeCanvas value={user.id} size={120} />
                                    </div>
                                    <div className="flex justify-center gap-2">
                                        <Button type="button" variant="outline" size="sm" onClick={handleDownloadQR}>Descargar</Button>
                                        <Button type="button" variant="outline" size="sm" onClick={handlePrintQR}>Imprimir</Button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </form>

                <DialogFooter>
                    <Button variant="outline" onClick={onClose} disabled={isSubmitting}>Cancelar</Button>
                    <Button type="submit" onClick={handleSubmit} disabled={isSubmitting}>
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {isSubmitting ? 'Guardando...' : (isEditing ? 'Actualizar' : 'Crear')}
                    </Button>
                </DialogFooter>

                <WebcamModal isOpen={webcamOpen} onClose={() => setWebcamOpen(false)} onCapture={handleWebcamCapture} />
            </DialogContent>
        </Dialog>
    );
}