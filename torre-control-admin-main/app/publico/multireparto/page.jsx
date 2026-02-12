"use client";
import React, { useState, Suspense, useEffect, useRef } from 'react';
// Importamos db, storage, auth y functions
import { db, storage, auth } from '@/app/utils/firebaseClient';
import { collection, query, getDocs, doc, getDoc, orderBy } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
// Importamos funciones para llamar a Cloud Functions
import { getFunctions, httpsCallable } from 'firebase/functions';

// --- Componentes Shadcn UI ---
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
    Loader2, CheckCircle, AlertTriangle, User, Building2, Phone, Plus, X,
    Package, ArrowRight, ArrowLeft, Camera, Car, Users, Briefcase, Search
} from "lucide-react";

// --- COLORES ---
const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";

// --- Componente para Subir Foto (Web) ---
const PhotoUploadWeb = ({ label, onChange, preview, onRemove, id, required, helpText }) => {
    const inputRef = useRef(null);
    return (
        <div className="space-y-2">
            <Label className={required ? "text-red-800 font-medium" : "font-medium"}>
                {label} {required && "*"}
            </Label>
            {helpText && <p className="text-xs text-gray-500 mb-2 bg-blue-50 p-2 rounded border border-blue-100">{helpText}</p>}

            {preview ? (
                <div className="relative w-full h-48 bg-gray-100 rounded-lg overflow-hidden border border-gray-200 group">
                    <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={onRemove}
                        >
                            <X className="h-4 w-4 mr-2" /> Eliminar Foto
                        </Button>
                    </div>
                </div>
            ) : (
                <div
                    onClick={() => inputRef.current?.click()}
                    className="border-2 border-dashed border-gray-300 hover:border-[#05261A] hover:bg-gray-50 rounded-lg h-32 flex flex-col items-center justify-center cursor-pointer transition-all group"
                >
                    <Camera className="h-8 w-8 text-gray-400 group-hover:text-[#05261A] mb-2" />
                    <span className="text-sm text-gray-500 font-medium">Tocar para subir foto</span>
                    <span className="text-xs text-gray-400">Cámara o Galería</span>
                    <input
                        ref={inputRef}
                        id={id}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={onChange}
                        className="hidden"
                    />
                </div>
            )}
        </div>
    );
};

function MultiRepartoForm() {
    // --- ESTADOS DE CONFIGURACIÓN ---
    const [isDirectMode, setIsDirectMode] = useState(false); // Por defecto false hasta cargar config
    const [fraccionamientos, setFraccionamientos] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');

    // --- ESTADOS DE FORMULARIO ---
    const [currentStep, setCurrentStep] = useState(1);

    // Datos Generales
    const [fraccionamientoId, setFraccionamientoId] = useState('');
    const [repartidorName, setRepartidorName] = useState('');
    const [repartidorCompany, setRepartidorCompany] = useState('');
    const [identificationId, setIdentificationId] = useState('');

    // Destinatarios y Seguridad
    const [reason, setReason] = useState('');
    const [currentPhone, setCurrentPhone] = useState('');
    const [phones, setPhones] = useState([]);
    const [numberOfCompanions, setNumberOfCompanions] = useState('');
    const [companionNames, setCompanionNames] = useState([]);

    // Vehículo y Carga
    const [vehiclePlates, setVehiclePlates] = useState('');
    const [vehicleInfo, setVehicleInfo] = useState('');
    const [cargoDetails, setCargoDetails] = useState('');
    const [comments, setComments] = useState('');

    // Archivos
    const [files, setFiles] = useState({ idPhoto: null, selfiePhoto: null, vehiclePhoto: null, cargoPhoto: null });
    const [previews, setPreviews] = useState({ idPhoto: null, selfiePhoto: null, vehiclePhoto: null, cargoPhoto: null });

    // UI
    const [formError, setFormError] = useState('');
    const [phoneError, setPhoneError] = useState('');
    const [status, setStatus] = useState('idle');
    const [uploadProgress, setUploadProgress] = useState('');
    const [isLoadingInit, setIsLoadingInit] = useState(true);

    const phoneInputRef = useRef(null);

    // --- INICIO: CARGAR FRACCIONAMIENTOS Y AUTH ---
    useEffect(() => {
        const init = async () => {
            try {
                setIsLoadingInit(true);

                // 2. Cargar Fraccionamientos
                const qFracc = query(collection(db, 'fraccionamientos'), orderBy('name'));
                const fraccSnap = await getDocs(qFracc);
                const fraccData = fraccSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setFraccionamientos(fraccData);

                // 3. Cargar Configuración Global
                const configDoc = await getDoc(doc(db, 'config', 'system'));
                const mode = configDoc.exists() && configDoc.data().multirepartoDirecto === true;
                setIsDirectMode(mode);

            } catch (err) {
                console.error("Error init:", err);
            } finally {
                setIsLoadingInit(false);
            }
        };
        init();
    }, []);

    // --- MANEJADORES DE ARCHIVOS ---
    const handleFileChange = (e, type) => {
        const file = e.target.files[0];
        if (file) {
            setFiles(prev => ({ ...prev, [type]: file }));
            setPreviews(prev => ({ ...prev, [type]: URL.createObjectURL(file) }));
        }
    };
    const handleRemoveFile = (type) => {
        setFiles(prev => ({ ...prev, [type]: null }));
        setPreviews(prev => ({ ...prev, [type]: null }));
    };
    const uploadImageToStorage = async (file, folder) => {
        if (!file) return null;
        const uid = auth.currentUser ? auth.currentUser.uid : 'anon_web';
        const storageRef = ref(storage, `multireparto_photos/${folder}/${Date.now()}_${uid}_${file.name}`);
        await uploadBytes(storageRef, file);
        return await getDownloadURL(storageRef);
    };

    // --- MANEJADORES DE INPUTS ---
    const handlePhoneInputChange = (e) => setCurrentPhone(e.target.value.replace(/[^0-9]/g, ''));

    const handleAddPhone = () => {
        setPhoneError('');
        if (currentPhone.length !== 10) { setPhoneError("El número debe tener 10 dígitos."); return; }
        if (phones.includes(currentPhone)) { setPhoneError("Número ya agregado."); return; }
        setPhones([...phones, currentPhone]);
        setCurrentPhone('');
        phoneInputRef.current?.focus();
    };

    const handleRemovePhone = (phone) => setPhones(phones.filter(p => p !== phone));

    const handleCompanionCountChange = (e) => {
        const val = e.target.value.replace(/[^0-9]/g, '');
        setNumberOfCompanions(val);
        const count = parseInt(val) || 0;
        setCompanionNames(prev => {
            if (count > prev.length) return [...prev, ...Array(count - prev.length).fill('')];
            return prev.slice(0, count);
        });
    };

    const handleCompanionNameChange = (index, value) => {
        const newArr = [...companionNames];
        newArr[index] = value;
        setCompanionNames(newArr);
    };

    // --- FILTRADO DE FRACCIONAMIENTOS ---
    const filteredFraccionamientos = fraccionamientos.filter(f =>
        f.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // --- NAVEGACIÓN Y VALIDACIÓN POR PASOS ---
    const handleNextStep = () => {
        setFormError('');
        setPhoneError('');

        if (currentStep === 1) {
            // Validar Paso 1
            if (!fraccionamientoId) return setFormError("Selecciona el fraccionamiento al que te diriges.");
            if (!repartidorName.trim()) return setFormError("Nombre es obligatorio.");
            if (!repartidorCompany.trim()) return setFormError("Empresa es obligatoria.");
            if (!identificationId.trim()) return setFormError("ID es obligatoria.");
            if (!files.idPhoto) return setFormError("Foto de ID es obligatoria.");

            setCurrentStep(2);
        } else if (currentStep === 2) {
            // Validar Paso 2
            if (!reason.trim()) return setFormError("El motivo de la visita es obligatorio.");
            if (isDirectMode && phones.length === 0) return setFormError("Agrega al menos un teléfono de destino.");
            if (parseInt(numberOfCompanions) > 0 && companionNames.some(n => !n.trim())) return setFormError("Nombres de acompañantes obligatorios.");
            if (!files.selfiePhoto) return setFormError("Selfie es obligatoria.");

            setCurrentStep(3);
        }
    };

    // --- SUBMIT FINAL ---
    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError('');

        if (!vehiclePlates.trim()) return setFormError("Placas son obligatorias.");
        if (!files.vehiclePhoto) return setFormError("Foto del vehículo es obligatoria.");

        setStatus('submitting');
        setUploadProgress('Subiendo evidencia multimedia...');

        try {
            // 1. Subir Fotos (Cliente -> Firebase Storage)
            const [idUrl, selfieUrl, vehicleUrl, cargoUrl] = await Promise.all([
                uploadImageToStorage(files.idPhoto, 'identifications'),
                uploadImageToStorage(files.selfiePhoto, 'selfies'),
                uploadImageToStorage(files.vehiclePhoto, 'vehicles'),
                uploadImageToStorage(files.cargoPhoto, 'cargo'),
            ]);

            setUploadProgress('Contactando a central...');

            // 2. Preparar Datos
            // Obtener nombre del fraccionamiento seleccionado
            const selectedFracc = fraccionamientos.find(f => f.id === fraccionamientoId);
            const fraccName = selectedFracc ? selectedFracc.name : 'Desconocido';

            const payload = {
                // Datos base
                repartidorName: repartidorName.trim(),
                repartidorCompany: repartidorCompany.trim(),
                identificationId: identificationId.trim(),

                // Config
                isDirectMode,
                phones, // Array de teléfonos (si aplica)

                // Ubicación
                fraccionamientoId,
                fraccionamientoName: fraccName,

                // URLs
                identificationPhotoUrl: idUrl,
                selfiePhotoUrl: selfieUrl,
                vehiclePhotoUrl: vehicleUrl,
                cargoPhotoUrl: cargoUrl,

                // Detalles
                reason: reason.trim(),
                vehiclePlates: vehiclePlates.toUpperCase().trim(),
                vehicleInfo: vehicleInfo.trim(),
                cargoDetails: cargoDetails.trim(),
                comments: comments.trim(),

                // Acompañantes
                numberOfCompanions: parseInt(numberOfCompanions) || 0,
                companionNames: companionNames.filter(n => n.trim() !== ''),
            };

            // 3. LLAMAR A CLOUD FUNCTION (Aquí ocurre la magia de Firestore y Push Notification)
            const functions = getFunctions();
            const requestMultiDelivery = httpsCallable(functions, 'requestMultiDelivery');

            await requestMultiDelivery(payload);

            setStatus('success');

        } catch (err) {
            console.error("Error en submit:", err);
            setFormError("Error al procesar la solicitud. Intenta nuevamente.");
            setStatus('idle');
        }
    };

    // --- RENDERIZADO ---

    if (isLoadingInit) return <div className="flex h-screen items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-green-800" /></div>;

    if (status === 'success') {
        return (
            <Card className="w-full max-w-lg text-center shadow-xl border-green-200 bg-green-50 mt-10 mx-auto">
                <CardHeader className="items-center pt-10">
                    <CheckCircle className="h-16 w-16 text-green-600" />
                    <CardTitle className="text-2xl text-green-800 mt-4">¡Solicitud Enviada!</CardTitle>
                </CardHeader>
                <CardContent className="pb-10 px-8">
                    <p className="text-green-700 text-lg mb-4">Hemos recibido tu información correctamente.</p>
                    <p className="text-gray-600 mb-6">Si corresponde, se ha enviado una notificación a los residentes. Por favor dirígete a la caseta.</p>
                    <Button className="w-full font-bold text-white" style={{ backgroundColor: COLOR_BASE }} onClick={() => window.location.reload()}>Nuevo Registro</Button>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 py-8 px-4 flex justify-center">
            <Card className="w-full max-w-3xl shadow-2xl border-t-8" style={{ borderTopColor: COLOR_BASE }}>
                <CardHeader className="text-center bg-gray-50/50 pb-6 border-b">
                    <div className="mx-auto p-3 rounded-xl w-fit mb-3" style={{ backgroundColor: 'rgba(5, 38, 26, 0.1)' }}>
                        <Package className="h-8 w-8" style={{ color: COLOR_BASE }} />
                    </div>
                    <CardTitle className="text-2xl font-bold text-gray-800">Registro de Multi-Reparto</CardTitle>
                    <CardDescription>Completa todos los pasos para agilizar tu acceso.</CardDescription>

                    {/* Indicador de Pasos */}
                    <div className="flex justify-center gap-2 mt-4">
                        {[1, 2, 3].map(s => (
                            <div key={s} className={`h-2 w-12 rounded-full transition-all ${currentStep >= s ? `bg-[${COLOR_BASE}]` : 'bg-gray-200'}`} style={{ backgroundColor: currentStep >= s ? COLOR_BASE : '#E5E7EB' }} />
                        ))}
                    </div>
                </CardHeader>

                <CardContent className="p-6 md:p-8">
                    {formError && (
                        <Alert variant="destructive" className="mb-6">
                            <AlertTriangle className="h-4 w-4" /><AlertTitle>Error</AlertTitle><AlertDescription>{formError}</AlertDescription>
                        </Alert>
                    )}

                    <form onSubmit={handleSubmit}>

                        {/* PASO 1: FRACCIONAMIENTO Y DATOS PERSONALES */}
                        {currentStep === 1 && (
                            <div className="space-y-6 animate-in slide-in-from-right">
                                {/* SELECTOR DE FRACCIONAMIENTO */}
                                <div className="space-y-2 bg-blue-50 p-4 rounded-lg border border-blue-100 mb-6">
                                    <Label htmlFor="fraccionamiento" className="text-blue-900 font-bold flex items-center gap-2 text-base">
                                        <Building2 className="h-5 w-5" /> ¿A qué Fraccionamiento te diriges? *
                                    </Label>

                                    {/* Buscador Simple */}
                                    <div className="relative mb-2">
                                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                                        <Input
                                            placeholder="Buscar fraccionamiento..."
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            className="pl-9 bg-white"
                                        />
                                    </div>

                                    <Select value={fraccionamientoId} onValueChange={setFraccionamientoId}>
                                        <SelectTrigger className="bg-white h-11">
                                            <SelectValue placeholder="Selecciona de la lista..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {filteredFraccionamientos.length > 0 ? (
                                                filteredFraccionamientos.map(f => (
                                                    <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                                                ))
                                            ) : (
                                                <div className="p-2 text-sm text-gray-500 text-center">No se encontraron resultados</div>
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <h3 className="text-lg font-semibold flex items-center gap-2" style={{ color: COLOR_BASE }}>
                                    <User className="h-5 w-5" /> 1. Datos del Responsable
                                </h3>
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div className="space-y-2"><Label>Nombre Completo *</Label><Input value={repartidorName} onChange={(e) => setRepartidorName(e.target.value)} /></div>
                                    <div className="space-y-2"><Label>Empresa *</Label><Input value={repartidorCompany} onChange={(e) => setRepartidorCompany(e.target.value)} /></div>
                                </div>
                                <div className="space-y-2"><Label>ID / INE (Folio) *</Label><Input value={identificationId} onChange={(e) => setIdentificationId(e.target.value)} /></div>
                                <PhotoUploadWeb label="Foto de Identificación *" id="idPhoto" required preview={previews.idPhoto} onChange={(e) => handleFileChange(e, 'idPhoto')} onRemove={() => handleRemoveFile('idPhoto')} />

                                <Button type="button" onClick={handleNextStep} className="w-full h-12 text-lg font-bold text-[#E0F252] mt-4" style={{ backgroundColor: COLOR_BASE }}>
                                    Siguiente <ArrowRight className="ml-2 h-5 w-5" />
                                </Button>
                            </div>
                        )}

                        {/* PASO 2: DETALLES Y SEGURIDAD */}
                        {currentStep === 2 && (
                            <div className="space-y-6 animate-in slide-in-from-right">
                                <Button variant="ghost" onClick={() => setCurrentStep(1)} className="p-0 h-auto text-gray-500 hover:text-gray-900 mb-2 hover:bg-transparent pl-0">
                                    <ArrowLeft className="mr-2 h-4 w-4" /> Volver
                                </Button>

                                <h3 className="text-lg font-semibold flex items-center gap-2" style={{ color: COLOR_BASE }}><Users className="h-5 w-5" /> 2. Seguridad y Destino</h3>

                                {/* DESTINATARIOS (SOLO SI ES DIRECTO) */}
                                {isDirectMode && (
                                    <div className="space-y-4 border-b pb-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="phone">Teléfono del Residente</Label>
                                            <div className="flex gap-2">
                                                <Input ref={phoneInputRef} type="tel" placeholder="10 dígitos" value={currentPhone} onChange={handlePhoneInputChange} onKeyDown={(e) => e.key === 'Enter' && handleAddPhone()} maxLength={10} />
                                                <Button type="button" onClick={handleAddPhone} style={{ backgroundColor: COLOR_ACCENT, color: 'black' }}><Plus className="h-4 w-4" /></Button>
                                            </div>
                                            {phoneError && <p className="text-red-500 text-sm">{phoneError}</p>}
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {phones.map((p, i) => (
                                                <Badge key={i} variant="secondary" className="pl-2 pr-1 py-1 bg-white border flex items-center gap-2">{p}<X className="h-3 w-3 cursor-pointer hover:text-red-500" onClick={() => handleRemovePhone(p)} /></Badge>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-2"><Label>Motivo de Visita *</Label><Input placeholder="Ej: Entregas varias" value={reason} onChange={(e) => setReason(e.target.value)} /></div>

                                <div className="space-y-2"><Label>Número de Acompañantes</Label><Input type="number" min="0" value={numberOfCompanions} onChange={handleCompanionCountChange} /></div>
                                {companionNames.length > 0 && (
                                    <div className="grid md:grid-cols-2 gap-3 bg-gray-50 p-3 rounded border">
                                        {companionNames.map((name, i) => (<Input key={i} placeholder={`Acompañante ${i + 1}`} value={name} onChange={(e) => handleCompanionNameChange(i, e.target.value)} />))}
                                    </div>
                                )}
                                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-3"><p className="text-sm text-yellow-800">La selfie debe mostrar tu rostro y el de tus acompañantes.</p></div>
                                <PhotoUploadWeb label="Selfie Grupal *" id="selfiePhoto" preview={previews.selfiePhoto} onChange={(e) => handleFileChange(e, 'selfiePhoto')} onRemove={() => handleRemoveFile('selfiePhoto')} required />

                                <Button type="button" onClick={handleNextStep} className="w-full h-12 text-lg font-bold text-[#E0F252] mt-4" style={{ backgroundColor: COLOR_BASE }}>
                                    Siguiente <ArrowRight className="ml-2 h-5 w-5" />
                                </Button>
                            </div>
                        )}

                        {/* PASO 3: VEHÍCULO Y CARGA */}
                        {currentStep === 3 && (
                            <div className="space-y-6 animate-in slide-in-from-right">
                                <Button variant="ghost" onClick={() => setCurrentStep(2)} className="p-0 h-auto text-gray-500 mb-2"><ArrowLeft className="mr-2 h-4 w-4" /> Volver</Button>

                                <h3 className="text-lg font-semibold flex items-center gap-2" style={{ color: COLOR_BASE }}><Car className="h-5 w-5" /> 3. Vehículo y Carga</h3>
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div className="space-y-2"><Label>Placas *</Label><Input value={vehiclePlates} onChange={(e) => setVehiclePlates(e.target.value.toUpperCase())} className="uppercase" required /></div>
                                    <div className="space-y-2"><Label>Descripción (Tipo/Color)</Label><Input value={vehicleInfo} onChange={(e) => setVehicleInfo(e.target.value)} /></div>
                                </div>
                                <PhotoUploadWeb label="Foto Vehículo (Frente/Placa) *" id="vehiclePhoto" required preview={previews.vehiclePhoto} onChange={(e) => handleFileChange(e, 'vehiclePhoto')} onRemove={() => handleRemoveFile('vehiclePhoto')} />

                                <h3 className="text-lg font-semibold flex items-center gap-2 mt-6" style={{ color: COLOR_BASE }}><Briefcase className="h-5 w-5" /> 4. Carga y Notas</h3>
                                <div className="space-y-2"><Label>Descripción de Carga</Label><Input placeholder="Cajas, herramientas..." value={cargoDetails} onChange={(e) => setCargoDetails(e.target.value)} /></div>
                                <PhotoUploadWeb label="Foto Carga (Opcional)" id="cargoPhoto" preview={previews.cargoPhoto} onChange={(e) => handleFileChange(e, 'cargoPhoto')} onRemove={() => handleRemoveFile('cargoPhoto')} />
                                <div className="space-y-2"><Label>Comentarios</Label><Textarea value={comments} onChange={(e) => setComments(e.target.value)} /></div>

                                <Button
                                    type="submit"
                                    className="w-full h-14 text-lg font-bold shadow-lg mt-6"
                                    style={{ backgroundColor: COLOR_BASE, color: COLOR_ACCENT }}
                                    disabled={status === 'submitting'}
                                    onClick={handleSubmit}
                                >
                                    {status === 'submitting' ? <span className="flex items-center gap-2"><Loader2 className="animate-spin" /> {uploadProgress || 'Procesando...'}</span> : "Finalizar Registro"}
                                </Button>
                            </div>
                        )}
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}

export default function MultiRepartoPage() {
    return (
        <Suspense fallback={
            <div className="flex min-h-screen w-full items-center justify-center bg-gray-100 p-4">
                <Loader2 className="h-12 w-12 animate-spin" style={{ color: COLOR_BASE }} />
            </div>
        }>
            <div className="flex min-h-screen w-full items-center justify-center bg-gray-100 p-4 font-sans">
                <MultiRepartoForm />
            </div>
        </Suspense>
    );
}