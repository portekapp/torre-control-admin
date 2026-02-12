"use client";
import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
// Importamos db, storage y auth para usar signInAnonymously si es necesario para las reglas de storage,
// aunque si las reglas son publicas para write, podría no necesitarse, pero es buena práctica.
import { db, storage, auth } from '@/app/utils/firebaseClient';
import { addDoc, collection, serverTimestamp, getDocs, query, orderBy } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

// --- Componentes Shadcn UI ---
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
// Iconos
import {
    Loader2, User, Building, CreditCard, Phone, FileText,
    Car, Users, Briefcase, Camera, UploadCloud, CheckCircle, X, Building2,
    AlertCircle
} from "lucide-react";

export default function RegistroProveedorPage() {
    const router = useRouter();

    // --- Estados del Formulario ---
    const [formData, setFormData] = useState({
        name: '',
        company: '',
        identification: '',
        phone: '',
        reason: '',
        vehiclePlates: '',
        vehicleInfo: '',
        numberOfCompanions: 0,
        equipmentDetails: '',
        registersEquipment: false,
        fraccionamientoId: '' // Nuevo campo obligatorio
    });

    const [companionNames, setCompanionNames] = useState([]);
    const [fraccionamientos, setFraccionamientos] = useState([]); // Lista para el select

    // --- Estados de Archivos ---
    const [files, setFiles] = useState({
        idPhoto: null,
        vehiclePhoto: null,
        equipmentPhoto: null
    });

    const [previews, setPreviews] = useState({
        idPhoto: null,
        vehiclePhoto: null,
        equipmentPhoto: null
    });

    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState('');

    // --- Cargar Fraccionamientos y Auth Anónima ---
    useEffect(() => {
        const init = async () => {
            try {


                // Cargar lista de fraccionamientos
                const q = query(collection(db, 'fraccionamientos'), orderBy('name'));
                const snapshot = await getDocs(q);
                const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setFraccionamientos(data);
            } catch (err) {
                console.error("Error inicializando:", err);
            }
        };
        init();
    }, []);

    // --- Manejadores ---
    const handleInputChange = (e) => {
        const { name, value } = e.target;

        if (name === "phone") {
            const onlyNumbers = value.replace(/\D/g, "").slice(0, 10);
            setFormData(prev => ({
                ...prev,
                phone: onlyNumbers,
            }));
            return;
        }

        setFormData(prev => ({ ...prev, [name]: value }));
    };


    const handleSelectChange = (value) => {
        setFormData(prev => ({ ...prev, fraccionamientoId: value }));
    };

    const handleFileChange = (e, type) => {
        const file = e.target.files[0];
        if (file) {
            setFiles(prev => ({ ...prev, [type]: file }));
            setPreviews(prev => ({ ...prev, [type]: URL.createObjectURL(file) }));
        }
    };

    const removeFile = (type) => {
        setFiles(prev => ({ ...prev, [type]: null }));
        setPreviews(prev => ({ ...prev, [type]: null }));
    };

    const handleCompanionsCountChange = (e) => {
        const count = parseInt(e.target.value) || 0;
        setFormData(prev => ({ ...prev, numberOfCompanions: count }));

        // Ajustar el array de nombres
        setCompanionNames(prev => {
            const newNames = [...prev];
            if (count > newNames.length) {
                return [...newNames, ...Array(count - newNames.length).fill('')];
            } else {
                return newNames.slice(0, count);
            }
        });
    };

    const handleCompanionNameChange = (index, value) => {
        const newNames = [...companionNames];
        newNames[index] = value;
        setCompanionNames(newNames);
    };

    const uploadImageToStorage = async (file, folder) => {
        if (!file) return null;
        // Usamos un timestamp + random string para evitar colisiones ya que no hay UID fijo
        const uniqueName = `${Date.now()}_${Math.random().toString(36).substring(7)}_${file.name}`;
        const storageRef = ref(storage, `free_access_photos/${folder}/${uniqueName}`);
        await uploadBytes(storageRef, file);
        return await getDownloadURL(storageRef);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        // Validaciones Básicas
        if (!formData.fraccionamientoId) {
            setError("Por favor selecciona el fraccionamiento al que deseas ingresar.");
            return;
        }
        if (!formData.name || !formData.company || !formData.identification || !formData.reason) {
            setError("Por favor completa los campos obligatorios (Nombre, Empresa, ID, Motivo).");
            return;
        }

        if (formData.registersEquipment && !formData.equipmentDetails) {
            setError("Si registras equipo, debes detallarlo en la descripción.");
            return;
        }

        setLoading(true);

        try {
            // 1. Subir Imágenes (Paralelo)
            const [idUrl, vehicleUrl, equipmentUrl] = await Promise.all([
                uploadImageToStorage(files.idPhoto, 'identifications'),
                uploadImageToStorage(files.vehiclePhoto, 'vehicles'),
                uploadImageToStorage(files.equipmentPhoto, 'equipment'),
            ]);

            // Obtener el nombre del fraccionamiento seleccionado para guardarlo también
            const selectedFraccionamiento = fraccionamientos.find(f => f.id === formData.fraccionamientoId);
            const fraccionamientoName = selectedFraccionamiento ? selectedFraccionamiento.name : 'Desconocido';

            // 2. Guardar en Firestore
            await addDoc(collection(db, 'freeAccess'), {
                ...formData,
                companionNames: companionNames.filter(n => n.trim() !== ''), // Limpiar nombres vacíos
                identificationPhotoUrl: idUrl,
                vehiclePhotoUrl: vehicleUrl,
                equipmentPhotoUrl: equipmentUrl,
                status: 'pending', // Entra como pendiente de validación
                entryTime: serverTimestamp(),
                exitTime: null,
                source: 'web_public', // Indicar que vino de la web pública
                fraccionamientoName: fraccionamientoName, // Guardar nombre para facilitar lectura
                createdAt: serverTimestamp(),
            });

            setSuccess(true);
            window.scrollTo(0, 0);

        } catch (err) {
            console.error("Error al registrar:", err);
            setError("Ocurrió un error al guardar el registro. Intenta de nuevo.");
        } finally {
            setLoading(false);
        }
    };

    const handleReset = () => {
        setFormData({
            name: '', company: '', identification: '', phone: '', reason: '',
            vehiclePlates: '', vehicleInfo: '', numberOfCompanions: 0,
            equipmentDetails: '', registersEquipment: false,
            fraccionamientoId: '' // Resetear también el select
        });
        setCompanionNames([]);
        setFiles({ idPhoto: null, vehiclePhoto: null, equipmentPhoto: null });
        setPreviews({ idPhoto: null, vehiclePhoto: null, equipmentPhoto: null });
        setSuccess(false);
        setError('');
    };

    if (success) {
        return (
            <div className="flex justify-center items-center min-h-[60vh] bg-gray-50 p-4">
                <Card className="w-full max-w-md text-center border-green-200 bg-green-50 shadow-lg">
                    <CardHeader>
                        <div className="mx-auto bg-green-100 p-3 rounded-full mb-4">
                            <CheckCircle className="h-12 w-12 text-green-600" />
                        </div>
                        <CardTitle className="text-green-800 text-2xl">¡Registro Exitoso!</CardTitle>
                        <CardDescription className="text-green-700">
                            Acércate a caseta para que el guardia valide y autorice tu entrada.
                        </CardDescription>
                    </CardHeader>
                    <CardFooter className="justify-center gap-4">
                        <Button className="bg-[#05261A] text-[#E0F252] hover:bg-[#0a3d2b]" onClick={handleReset}>Registrar Otro</Button>
                    </CardFooter>
                </Card>
            </div>
        );
    }


    return (
        <div className="min-h-screen bg-gray-50 py-10 px-4">
            <div className="max-w-4xl mx-auto">
                <div className="mb-8 text-center md:text-left">
                    <h1 className="text-3xl font-bold text-[#05261A]">Registro de Acceso Libre</h1>
                    <p className="text-gray-500 mt-2">Alta de proveedores, contratistas y servicios generales.</p>
                </div>

                <form onSubmit={handleSubmit}>
                    <Card className="border-t-4 border-t-[#05261A] shadow-lg">
                        <CardHeader>
                            <CardTitle>Información de Ingreso</CardTitle>
                            <CardDescription>Completa todos los datos requeridos para la auditoría.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-6">

                            {/* SELECTOR DE FRACCIONAMIENTO (OBLIGATORIO) */}
                            <div className="bg-blue-50 p-6 rounded-lg border border-blue-100 mb-2">
                                <div className="space-y-2">
                                    <Label htmlFor="fraccionamiento" className="flex items-center gap-2 text-blue-900 font-bold text-lg">
                                        <Building2 className="h-5 w-5" /> Fraccionamiento / Residencial *
                                    </Label>
                                    <Select value={formData.fraccionamientoId} onValueChange={handleSelectChange}>
                                        <SelectTrigger className="bg-white h-12 text-lg">
                                            <SelectValue placeholder="Selecciona el fraccionamiento..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {fraccionamientos.map(f => (
                                                <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <Separator />

                            <h3 className="font-semibold text-[#05261A] text-lg flex items-center gap-2 mt-2">
                                <User className="h-5 w-5" /> Datos del Responsable
                            </h3>

                            {/* Fila 1 */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="name">Nombre Completo *</Label>
                                    <Input id="name" name="name" placeholder="Nombre del conductor" value={formData.name} onChange={handleInputChange} required className="h-11" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="company">Empresa *</Label>
                                    <Input id="company" name="company" placeholder="CFE, Telmex, Rec. Basura..." value={formData.company} onChange={handleInputChange} required className="h-11" />
                                </div>
                            </div>

                            {/* Fila 2 */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="identification">Identificación (INE/Gafete) *</Label>
                                    <Input id="identification" name="identification" placeholder="Número o Tipo de ID" value={formData.identification} onChange={handleInputChange} required className="h-11" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="phone">Teléfono *</Label>
                                    <Input maxLength={10} inputMode="numeric"
                                        id="phone" name="phone" type="tel" required value={formData.phone} onChange={handleInputChange} className="h-11" />
                                </div>
                            </div>

                            {/* Motivo */}
                            <div className="space-y-2">
                                <Label htmlFor="reason">Motivo de Visita *</Label>
                                <Textarea id="reason" name="reason" placeholder="Ej: Reparación de fuga en área común..." value={formData.reason} onChange={handleInputChange} required className="min-h-[80px]" />
                            </div>

                            {/* Foto ID */}
                            <div className="space-y-2">
                                <Label>Fotografía de Identificación (Opcional)</Label>
                                <div className="flex items-center gap-4">
                                    <div className="relative group cursor-pointer border-2 border-dashed border-gray-300 rounded-lg hover:bg-gray-50 hover:border-[#05261A] transition-all p-4 flex-1 flex flex-col items-center justify-center h-32 bg-gray-50">
                                        <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleFileChange(e, 'idPhoto')} />
                                        {!previews.idPhoto ? (
                                            <>
                                                <Camera className="h-8 w-8 text-gray-400 mb-2 group-hover:text-[#05261A]" />
                                                <span className="text-sm text-gray-500 font-medium">Click para subir foto</span>
                                            </>
                                        ) : (
                                            <img src={previews.idPhoto} alt="ID Preview" className="h-full object-contain rounded-md" />
                                        )}
                                    </div>
                                    {previews.idPhoto && <Button type="button" variant="ghost" size="icon" onClick={() => removeFile('idPhoto')}><X className="h-4 w-4 text-red-500" /></Button>}
                                </div>
                            </div>

                            <Separator className="my-2" />

                            <h3 className="font-semibold text-[#05261A] text-lg flex items-center gap-2">
                                <Car className="h-5 w-5" /> Vehículo y Acompañantes
                            </h3>

                            {/* Vehículo */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="vehiclePlates">Placas</Label>
                                    <Input id="vehiclePlates" required name="vehiclePlates" placeholder="ABC-123" value={formData.vehiclePlates} onChange={handleInputChange} className="h-11 uppercase" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="vehicleInfo">Descripción</Label>
                                    <Input id="vehicleInfo" required name="vehicleInfo" placeholder="Nissan Blanca con escalera" value={formData.vehicleInfo} onChange={handleInputChange} className="h-11" />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Foto Vehículo */}
                                <div className="space-y-2">
                                    <Label>Foto Vehículo (Opcional)</Label>
                                    <div className="flex items-center gap-4">
                                        <div className="relative group cursor-pointer border-2 border-dashed border-gray-300 rounded-lg hover:bg-gray-50 hover:border-[#05261A] transition-all p-4 flex-1 flex flex-col items-center justify-center h-24 bg-gray-50">
                                            <input type="file" required accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleFileChange(e, 'vehiclePhoto')} />
                                            {!previews.vehiclePhoto ? (
                                                <div className="flex flex-col items-center">
                                                    <UploadCloud className="h-6 w-6 text-gray-400 mb-1 group-hover:text-[#05261A]" />
                                                    <span className="text-xs text-gray-500">Subir</span>
                                                </div>
                                            ) : (
                                                <img src={previews.vehiclePhoto} alt="Preview" className="h-full object-contain rounded-md" />
                                            )}
                                        </div>
                                        {previews.vehiclePhoto && <Button type="button" variant="ghost" size="icon" onClick={() => removeFile('vehiclePhoto')}><X className="h-4 w-4 text-red-500" /></Button>}
                                    </div>
                                </div>

                                {/* Acompañantes Count */}
                                <div className="space-y-2">
                                    <Label htmlFor="numberOfCompanions">Número de Acompañantes</Label>
                                    <Input
                                        id="numberOfCompanions"
                                        type="number"
                                        min="0"
                                        placeholder="0"
                                        value={formData.numberOfCompanions}
                                        onChange={handleCompanionsCountChange}
                                        className="h-11"
                                    />
                                </div>
                            </div>

                            {/* Nombres de Acompañantes */}
                            {companionNames.length > 0 && (
                                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                                    <Label className="mb-2 block text-xs uppercase text-gray-500 font-bold">Nombres de Acompañantes</Label>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {companionNames.map((name, index) => (
                                            <div key={index} className="space-y-1">
                                                <Input
                                                    value={name}
                                                    onChange={(e) => handleCompanionNameChange(index, e.target.value)}
                                                    placeholder={`Nombre del acompañante ${index + 1}`}
                                                    className="bg-white"
                                                    required
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <Separator className="my-2" />

                            {/* Equipo de Trabajo */}
                            <div className="space-y-4">
                                <div className="flex items-center justify-between bg-gray-50 p-3 rounded-lg border">
                                    <h3 className="font-semibold flex items-center gap-2 text-[#05261A]"><Briefcase className="h-5 w-5" /> Equipo de Trabajo</h3>
                                    <div className="flex items-center space-x-2">
                                        <Switch
                                            id="registersEquipment"
                                            checked={formData.registersEquipment}
                                            onCheckedChange={(checked) => setFormData(prev => ({ ...prev, registersEquipment: checked }))}
                                        />
                                        <Label htmlFor="registersEquipment" className="cursor-pointer">Registrar Equipo</Label>
                                    </div>
                                </div>

                                {formData.registersEquipment && (
                                    <div className="space-y-4 pl-4 border-l-4 border-[#E0F252] animate-in slide-in-from-left-2 duration-300">
                                        <div className="space-y-2">
                                            <Label htmlFor="equipmentDetails">Detalle del Equipo *</Label>
                                            <Textarea
                                                id="equipmentDetails"
                                                name="equipmentDetails"
                                                placeholder="Ej: Taladro, caja de herramientas, escalera..."
                                                value={formData.equipmentDetails}
                                                onChange={handleInputChange}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Foto del Equipo (Opcional)</Label>
                                            <div className="flex items-center gap-4">
                                                <div className="relative group cursor-pointer border-2 border-dashed border-gray-300 rounded-lg hover:bg-gray-50 hover:border-[#05261A] transition-all p-4 flex-1 flex flex-col items-center justify-center h-24">
                                                    <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleFileChange(e, 'equipmentPhoto')} />
                                                    {!previews.equipmentPhoto ? (
                                                        <div className="flex flex-col items-center">
                                                            <Camera className="h-6 w-6 text-gray-400 mb-1 group-hover:text-[#05261A]" />
                                                            <span className="text-xs text-gray-500">Subir foto</span>
                                                        </div>
                                                    ) : (
                                                        <img src={previews.equipmentPhoto} alt="Equipment Preview" className="h-full object-contain rounded-md" />
                                                    )}
                                                </div>
                                                {previews.equipmentPhoto && <Button type="button" variant="ghost" size="icon" onClick={() => removeFile('equipmentPhoto')}><X className="h-4 w-4 text-red-500" /></Button>}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {error && (
                                <Alert variant="destructive">
                                    <AlertCircle className="h-4 w-4" />
                                    <AlertTitle>Error</AlertTitle>
                                    <AlertDescription>{error}</AlertDescription>
                                </Alert>
                            )}

                        </CardContent>
                        <CardFooter className="flex justify-end gap-4 bg-gray-50 rounded-b-xl pt-6">
                            <Button
                                type="submit"
                                disabled={loading}
                                className="bg-[#05261A] text-[#E0F252] hover:bg-[#0a3d2b] w-full md:w-auto h-12 text-lg font-bold shadow-md"
                            >
                                {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Guardando...</> : "Registrar Entrada"}
                            </Button>
                        </CardFooter>
                    </Card>
                </form>
            </div>
        </div>
    );
}