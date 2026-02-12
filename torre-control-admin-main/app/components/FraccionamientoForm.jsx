"use client";
import React, { useState, useEffect, useRef } from 'react';
import { db, storage, firebaseConfig } from '@/app/utils/firebaseClient';
// Importamos getDoc y updateDoc para leer/escribir datos del usuario
import { collection, addDoc, doc, updateDoc, getDoc, getDocs, query, orderBy, setDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
// Importaciones para crear usuario secundario
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";
import { useAuth } from '@/app/contexts/AuthContext'; // Importar contexto para validar rol

// UI
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Building, User, Lock, Mail, Phone } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function FraccionamientoForm({ frac, onClose, onSave }) {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';
    const isEditing = !!frac;

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [parentFraccionamientos, setParentFraccionamientos] = useState([]);

    // Estados del Formulario Fraccionamiento
    const [name, setName] = useState('');
    const [address, setAddress] = useState('');
    const [parentId, setParentId] = useState('none');
    const [photoFile, setPhotoFile] = useState(null);
    const [photoPreview, setPhotoPreview] = useState(null);

    // Estados para el Admin del Fraccionamiento
    const [adminName, setAdminName] = useState('');
    const [adminEmail, setAdminEmail] = useState('');
    const [adminPassword, setAdminPassword] = useState('');
    const [adminPhone, setAdminPhone] = useState(''); // Nuevo campo para teléfono

    const fileInputRef = useRef(null);

    // Cargar datos
    useEffect(() => {
        // 1. Cargar lista de padres (para select)
        const fetchParents = async () => {
            const q = query(collection(db, 'fraccionamientos'), orderBy('name'));
            const snapshot = await getDocs(q);
            const data = snapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() }))
                .filter(item => item.id !== frac?.id);
            setParentFraccionamientos(data);
        };
        fetchParents();

        // 2. Si es edición, cargar datos del fraccionamiento Y del admin
        if (isEditing && frac) {
            setName(frac.name || '');
            setAddress(frac.address || '');
            setParentId(frac.parentFraccionamientoId || 'none');
            setPhotoPreview(frac.photoUrl || null);

            // Cargar datos del administrador asociado
            if (frac.adminId) {
                const fetchAdminData = async () => {
                    try {
                        const adminDocSnap = await getDoc(doc(db, 'users', frac.adminId));
                        if (adminDocSnap.exists()) {
                            const adminData = adminDocSnap.data();
                            setAdminName(adminData.name || '');
                            setAdminEmail(adminData.email || '');
                            setAdminPhone(adminData.phone || ''); // Cargar teléfono existente
                        }
                    } catch (err) {
                        console.error("Error al cargar datos del admin:", err);
                    }
                };
                fetchAdminData();
            }
        }
    }, [frac, isEditing]);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setPhotoFile(file);
            setPhotoPreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!name.trim()) { setError("El nombre es obligatorio."); return; }
        if (!address.trim()) { setError("La dirección es obligatoria."); return; }

        if (!isEditing && (!adminName || !adminEmail || !adminPassword)) {
            setError("Debes asignar un Administrador inicial.");
            return;
        }

        setLoading(true);

        try {
            // 1. Subir Foto (si hay nueva)
            let photoUrl = frac?.photoUrl || null;
            if (photoFile) {
                const storageRef = ref(storage, `fraccionamientos/${Date.now()}_${photoFile.name}`);
                await uploadBytes(storageRef, photoFile);
                photoUrl = await getDownloadURL(storageRef);
            }

            let adminId = frac?.adminId || null;

            // 2. CREAR USUARIO ADMIN (Solo si es nuevo registro)
            if (!isEditing) {
                const secondaryAppName = `frac-admin-creator-${Date.now()}`;
                const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
                const secondaryAuth = getAuth(secondaryApp);

                try {
                    const userCredential = await createUserWithEmailAndPassword(secondaryAuth, adminEmail, adminPassword);
                    adminId = userCredential.user.uid;

                    await setDoc(doc(db, 'users', adminId), {
                        name: adminName,
                        email: adminEmail,
                        phone: adminPhone, // Guardar teléfono al crear
                        role: 'fraccionamiento_admin',
                        createdAt: new Date(),
                    });

                    await secondaryAuth.signOut();
                    deleteApp(secondaryApp);

                } catch (authErr) {
                    deleteApp(secondaryApp);
                    if (authErr.code === 'auth/email-already-in-use') {
                        throw new Error("El correo del administrador ya está registrado.");
                    }
                    throw authErr;
                }
            } else if (isEditing && adminId && isSuperAdmin) {
                // Si es edición y soy Super Admin, actualizar datos del usuario admin (teléfono)
                await updateDoc(doc(db, 'users', adminId), {
                    phone: adminPhone,
                    // name: adminName // Podrías permitir editar nombre si quisieras
                });
            }

            // 3. Guardar/Actualizar Fraccionamiento
            const fracData = {
                name,
                address,
                photoUrl,
                parentFraccionamientoId: parentId === 'none' ? null : parentId,
                updatedAt: new Date()
            };

            if (!isEditing) {
                fracData.createdAt = new Date();
                fracData.adminId = adminId;

                const docRef = await addDoc(collection(db, 'fraccionamientos'), fracData);

                // Vincular al admin con el fraccionamiento
                await updateDoc(doc(db, 'users', adminId), {
                    fraccionamientoId: docRef.id,
                    fraccionamientoName: name
                });

            } else {
                await updateDoc(doc(db, 'fraccionamientos', frac.id), fracData);
            }

            onSave();
            onClose();

        } catch (err) {
            console.error("Error:", err);
            setError(err.message || "Error al guardar.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={true} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Editar Fraccionamiento' : 'Registrar Nuevo Fraccionamiento'}</DialogTitle>
                    <DialogDescription>
                        Configura los detalles del conjunto residencial y su administrador.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6 py-4">
                    {/* FOTO */}
                    <div className="flex justify-center">
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="w-full h-48 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 overflow-hidden relative"
                        >
                            {photoPreview ? (
                                <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                            ) : (
                                <>
                                    <Building className="h-10 w-10 text-gray-400 mb-2" />
                                    <span className="text-sm text-gray-500">Subir Foto de Portada</span>
                                </>
                            )}
                            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="name">Nombre del Fraccionamiento *</Label>
                            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Residencial Los Olivos" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="parent">Pertenece a (Sub-fraccionamiento)</Label>
                            <Select value={parentId} onValueChange={setParentId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Seleccionar..." />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">Ninguno (Principal)</SelectItem>
                                    {parentFraccionamientos.map(p => (
                                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="address">Dirección Completa *</Label>
                        <Textarea id="address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Calle, Número, Colonia, CP..." />
                    </div>

                    {/* SECCIÓN ADMINISTRADOR (VISIBLE SIEMPRE, EDITABLE SI ES SUPER ADMIN) */}
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 space-y-4">
                        <div className="flex items-center gap-2 mb-2">
                            <User className="h-5 w-5 text-blue-700" />
                            <h3 className="font-semibold text-blue-900">
                                {isEditing ? 'Datos del Administrador' : 'Crear Administrador'}
                            </h3>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label className="text-blue-900">Nombre del Admin</Label>
                                {/* Nombre solo lectura en edición para evitar conflictos, o editable si prefieres */}
                                <Input
                                    value={adminName}
                                    onChange={(e) => setAdminName(e.target.value)}
                                    placeholder="Nombre completo"
                                    className="bg-white"
                                    disabled={isEditing}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-blue-900">Email (Acceso)</Label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                                    <Input
                                        type="email"
                                        value={adminEmail}
                                        onChange={(e) => setAdminEmail(e.target.value)}
                                        placeholder="admin@fracc.com"
                                        className="bg-white pl-9"
                                        disabled={isEditing}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            {/* Teléfono: Editable siempre si eres Super Admin */}
                            <div className="space-y-2">
                                <Label className="text-blue-900">Teléfono de Contacto</Label>
                                <div className="relative">
                                    <Phone className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                                    <Input
                                        value={adminPhone}
                                        onChange={(e) => setAdminPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                                        placeholder="10 dígitos"
                                        className="bg-white pl-9"
                                        disabled={!isSuperAdmin && isEditing} // Solo super admin puede editar esto en modo edición
                                    />
                                </div>
                            </div>

                            {/* Contraseña: Solo al crear */}
                            {!isEditing && (
                                <div className="space-y-2">
                                    <Label className="text-blue-900">Contraseña Temporal</Label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                                        <Input type="password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder="********" className="bg-white pl-9" />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {error && (
                        <Alert variant="destructive">
                            <AlertTitle>Error</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancelar</Button>
                        <Button type="submit" disabled={loading} className="bg-[#05261A] text-[#E0F252] hover:bg-[#0a3d2b]">
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isEditing ? 'Guardar Cambios' : 'Crear Fraccionamiento y Admin'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}