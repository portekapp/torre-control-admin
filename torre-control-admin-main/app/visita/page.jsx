"use client";
import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { db, functions, httpsCallable } from '@/app/utils/firebaseClient';
import { collection, query, where, getDocs, doc, getDoc, updateDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';

// --- Importaciones de Shadcn UI y Lucide Icons ---
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
    Loader2, Home, QrCode, ArrowRight, CheckCircle, AlertTriangle,
    Calendar as CalendarIcon, Clock, User, Phone, Car, Hash, Users,
    Footprints, Bike, Infinity as InfinityIcon, RefreshCw
} from "lucide-react";

moment.locale('es');

const COLOR_BASE = "#05261A";
const COLOR_ACCENT = "#E0F252";
const VEHICLE_COLORS = ['Blanco', 'Negro', 'Gris', 'Rojo', 'Azul', 'Verde', 'Plateado', 'Otro'];
const ENTRY_METHODS = [
    { label: 'Automóvil', value: 'Automóvil', icon: Car },
    { label: 'Motocicleta', value: 'Motocicleta', icon: Bike },
    { label: 'A pie (Peatón)', value: 'Peatón', icon: Footprints },
    { label: 'Carrito de Golf', value: 'Carrito de Golf', icon: Car },
];

// --- Componente Interno que Maneja toda la Lógica ---
function VisitPageContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const code = searchParams.get('code');

    // Estados de la UI
    const [step, setStep] = useState('loading');
    const [loadingMessage, setLoadingMessage] = useState('Verificando código...');
    const [errorMessage, setErrorMessage] = useState('');

    // Datos de la invitación
    const [accessCodeData, setAccessCodeData] = useState(null);
    const [accessCodeId, setAccessCodeId] = useState(null);
    const [colonoName, setColonoName] = useState('');

    // Estados del formulario
    const [visitorName, setVisitorName] = useState('');
    const [visitorPhone, setVisitorPhone] = useState('');
    const [visitType, setVisitType] = useState('Personal');
    const [startDate, setStartDate] = useState(new Date());
    const [startTime, setStartTime] = useState(moment().format("HH:mm"));
    const [endDate, setEndDate] = useState(new Date(Date.now() + 2 * 60 * 60 * 1000));
    const [endTime, setEndTime] = useState(moment().add(2, 'hours').format("HH:mm"));
    const [entryMethod, setEntryMethod] = useState('Automóvil');
    const [vehiclePlates, setVehiclePlates] = useState('');
    const [vehicleColor, setVehicleColor] = useState('');
    const [numberOfCompanions, setNumberOfCompanions] = useState('');
    const [companionNames, setCompanionNames] = useState([]);

    useEffect(() => {
        if (!code) {
            setErrorMessage("No se proporcionó un código de visita en el enlace.");
            setStep('error');
            return;
        }

        const validateCode = async () => {
            try {
                // 1. Buscar el código de acceso
                const q = query(
                    collection(db, 'propertyAccessCodes'),
                    where('code', '==', code),
                    where('status', '==', 'active')
                );
                const querySnapshot = await getDocs(q);

                if (querySnapshot.empty) {
                    setErrorMessage("Este código no es válido, ya fue utilizado o ha expirado.");
                    setStep('error');
                    return;
                }

                const codeDoc = querySnapshot.docs[0];
                const data = codeDoc.data();
                setAccessCodeId(codeDoc.id);
                setAccessCodeData(data);

                // 2. BUSCAR EL NOMBRE REAL DEL COLONO
                if (data.colonoId) {
                    const userRef = doc(db, 'users', data.colonoId);
                    const userSnap = await getDoc(userRef);
                    if (userSnap.exists()) {
                        setColonoName(userSnap.data().name);
                    } else {
                        setColonoName(data.colonoName);
                    }
                } else {
                    setColonoName(data.colonoName);
                }

                setStep('form');

            } catch (err) {
                console.error("Error al validar código:", err);
                setErrorMessage("Ocurrió un problema al verificar el código.");
                setStep('error');
            }
        };

        validateCode();
    }, [code]);

    const combineDateTime = (date, timeString) => {
        const [hours, minutes] = timeString.split(':').map(Number);
        const newDate = new Date(date);
        newDate.setHours(hours, minutes, 0, 0);
        return newDate;
    };

    // --- FUNCIÓN PARA REINICIAR EL FORMULARIO ---
    const handleReset = () => {
        setVisitorName('');
        setVisitorPhone('');
        setVisitType('Personal');
        setStartDate(new Date());
        setEndDate(new Date(Date.now() + 2 * 60 * 60 * 1000));
        setVehiclePlates('');
        setVehicleColor('');
        setNumberOfCompanions('');
        setCompanionNames([]);
        setStep('form');
    };

    const handleCompanionCountChange = (e) => {
        const val = e.target.value.replace(/[^0-9]/g, '');
        setNumberOfCompanions(val);
        const count = parseInt(val) || 0;
        setCompanionNames(prev => {
            const newArr = [...prev];
            if (count > prev.length) return [...newArr, ...Array(count - prev.length).fill('')];
            return newArr.slice(0, count);
        });
    };

    const handleCompanionNameChange = (index, value) => {
        const newArr = [...companionNames];
        newArr[index] = value;
        setCompanionNames(newArr);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // --- VALIDACIONES ---
        if (!visitorName.trim()) {
            alert("El nombre del visitante es obligatorio.");
            return;
        }
        if (entryMethod !== 'Peatón') {
            if (!vehiclePlates.trim() || !vehicleColor) {
                alert("Si ingresas en vehículo, las placas y el color son obligatorios.");
                return;
            }
        }
        if (visitType === 'Social' && parseInt(numberOfCompanions) > 0) {
            if (companionNames.some(n => !n.trim())) {
                alert("Por favor ingresa el nombre de todos los acompañantes.");
                return;
            }
        }

        setLoadingMessage('Enviando solicitud...');
        setStep('loading');

        try {
            const finalStartDate = combineDateTime(startDate, startTime);
            const finalEndDate = combineDateTime(endDate, endTime);

            if (finalEndDate <= finalStartDate) {
                alert("La fecha/hora de fin debe ser posterior al inicio.");
                setStep('form');
                return;
            }

            // 1. Invalidar el código de acceso (SOLO SI NO ES PERMANENTE)
            if (!accessCodeData.isPermanent) {
                const codeRef = doc(db, 'propertyAccessCodes', accessCodeId);
                await updateDoc(codeRef, { status: 'used' });
            }

            // 2. Crear la solicitud de visita
            const visitDocRef = await addDoc(collection(db, 'visits'), {
                colonoId: accessCodeData.colonoId,
                propertyAddress: accessCodeData.propertyAddress,
                propertyId: accessCodeData.propertyId || null,
                status: 'pending_approval',
                createdAt: serverTimestamp(),
                visitorName: visitorName.trim(),
                visitorPhone: visitorPhone.trim(),
                visitType: visitType,
                visitDate: finalStartDate,
                visitStartDate: finalStartDate,
                visitEndDate: finalEndDate,
                track: "out",
                entryMethod: entryMethod,
                vehicle: entryMethod !== 'Peatón' ? {
                    type: entryMethod,
                    plates: vehiclePlates.toUpperCase(),
                    color: vehicleColor
                } : null,
                companions: visitType === 'Social' ? companionNames : []
            });



            // --- NUEVO: LLAMAR A LA CLOUD FUNCTION PARA ENVIAR LA PUSH NOTIFICATION ---
            const sendApprovalPush = httpsCallable(functions, 'sendApprovalPush');

            await sendApprovalPush({
                colonoId: accessCodeData.colonoId,
                visitId: visitDocRef.id, // ID del registro recién creado
                visitorName: visitorName.trim(),
                propertyAddress: accessCodeData.propertyAddress,
                vehiclePlates: vehiclePlates.toUpperCase()
            });
            // --------------------------------------------------------------------------

            // Solo logueamos en consola
            console.log(`PUSH NOTIFICATION: Enviar a colono ${accessCodeData.colonoId}`);

            setStep('success');

        } catch (err) {
            console.error("Error al enviar:", err);
            setErrorMessage("No se pudo enviar la solicitud. Por favor, intenta de nuevo.");
            setStep('error');
        }
    };

    if (step === 'loading') {
        return (
            <Card className="w-full max-w-md text-center border-none shadow-lg">
                <CardHeader><CardTitle className="text-[#05261A]">Verificando Invitación</CardTitle></CardHeader>
                <CardContent className="flex flex-col items-center justify-center space-y-4 p-10">
                    <Loader2 className="h-12 w-12 animate-spin text-[#05261A]" />
                    <p className="text-gray-500">{loadingMessage}</p>
                </CardContent>
            </Card>
        );
    }

    if (step === 'error') {
        return (
            <Card className="w-full max-w-md text-center border-red-200 bg-red-50">
                <CardHeader className="items-center">
                    <AlertTriangle className="h-12 w-12 text-red-500 mx-auto" />
                    <CardTitle className="text-red-700 mt-4">Error de Acceso</CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-center text-gray-600">{errorMessage}</p>
                </CardContent>
                <CardFooter>
                    {/* Nota: Aquí no usamos router.push porque es una página pública y puede no haber historial */}
                    <Button variant="outline" className="w-full" onClick={() => window.location.reload()}>
                        Intentar de nuevo
                    </Button>
                </CardFooter>
            </Card>
        );
    }

    if (step === 'success') {
        return (
            <Card className="w-full max-w-md text-center border-green-200 bg-green-50 shadow-md">
                <CardHeader className="items-center">
                    <CheckCircle className="h-16 w-16 text-green-600 mx-auto" />
                    <CardTitle className="text-green-800 mt-4 text-2xl">¡Solicitud Enviada!</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <p className="text-green-700">
                        Tu registro ha sido enviado a <strong>{colonoName}</strong>.
                    </p>
                    <p className="text-gray-600 text-sm">
                        Una vez que apruebe tu visita, recibirás tu código QR de acceso.
                    </p>

                    {/* --- BOTÓN PARA REUTILIZAR CÓDIGO PERMANENTE --- */}
                    {accessCodeData?.isPermanent && (
                        <Button
                            className="w-full mt-6 bg-[#05261A] text-[#E0F252] hover:bg-[#0a3d2b] font-bold"
                            onClick={handleReset}
                        >
                            <RefreshCw className="mr-2 h-4 w-4" />
                            Volver a registrarme
                        </Button>
                    )}
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="w-full max-w-lg shadow-xl border-t-4 border-t-[#05261A]">
            <CardHeader className="text-center pb-2">
                <div className="bg-[#05261A] w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-2">
                    <QrCode className="h-8 w-8 text-[#E0F252]" />
                </div>
                <CardTitle className="text-2xl text-[#05261A]">Solicitud de Visita</CardTitle>
                <CardDescription className="text-gray-500">
                    Visita a <span className="font-bold text-[#05261A]">{colonoName}</span>
                    <br />
                    en <span className="font-medium text-gray-700">{accessCodeData.propertyAddress}</span>
                </CardDescription>
            </CardHeader>

            <CardContent className="p-6">
                {/* --- AVISO DE CÓDIGO PERMANENTE --- */}
                {accessCodeData.isPermanent && (
                    <div className="mb-6 flex items-center justify-center gap-3 rounded-lg border border-[#E0F252] bg-[#fcfef0] p-4 text-center text-sm text-[#05261A] shadow-sm">
                        <InfinityIcon className="h-5 w-5 text-[#05261A]" />
                        <span className="font-semibold">Estás utilizando un código permanente. Puedes usarlo cuantas veces quieras.</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold text-[#05261A] border-b pb-2 flex items-center gap-2">
                            <User className="h-5 w-5" /> Tus Datos
                        </h3>
                        <div className="space-y-2">
                            <Label htmlFor="name">Nombre Completo *</Label>
                            <Input id="name" placeholder="Tu nombre" value={visitorName} onChange={(e) => setVisitorName(e.target.value)} required className="h-12 text-lg focus:ring-[#05261A]" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="phone">Teléfono *</Label>
                            <Input
                                id="phone"
                                type="tel"
                                required
                                placeholder="Tu número de teléfono"
                                value={visitorPhone}
                                onChange={(e) => {
                                    // Permitir solo números
                                    const value = e.target.value.replace(/\D/g, '');
                                    // Limitar a 10 caracteres
                                    const limitedValue = value.slice(0, 10);
                                    setVisitorPhone(limitedValue);
                                }}
                                maxLength={10}
                                pattern="[0-9]*"
                                inputMode="numeric"
                                className="h-12"
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold text-[#05261A] border-b pb-2 flex items-center gap-2">
                            <CalendarIcon className="h-5 w-5" /> Detalles de la Visita
                        </h3>

                        <div className="space-y-2">
                            <Label>Tipo de Visita</Label>
                            <div className="grid grid-cols-2 gap-2">
                                {['Social', 'Servicio', 'Delivery'].map(type => (
                                    <Button
                                        key={type}
                                        type="button"
                                        variant={visitType === type ? 'default' : 'outline'}
                                        className={cn(
                                            "w-full",
                                            visitType === type ? "bg-[#05261A] text-white hover:bg-[#0a3d2b]" : "text-gray-600"
                                        )}
                                        onClick={() => setVisitType(type)}
                                    >
                                        {type}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* Acompañantes */}
                        {visitType === 'Social' && (
                            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 space-y-3">
                                <div className="space-y-2">
                                    <Label>Número de Acompañantes</Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        placeholder="0"
                                        value={numberOfCompanions}
                                        onChange={handleCompanionCountChange}
                                    />
                                </div>
                                {companionNames.length > 0 && (
                                    <div className="space-y-2">
                                        <Label>Nombres</Label>
                                        {companionNames.map((name, index) => (
                                            <Input
                                                key={index}
                                                placeholder={`Nombre Acompañante ${index + 1}`}
                                                value={name}
                                                onChange={(e) => handleCompanionNameChange(index, e.target.value)}
                                                className="mb-2 bg-white"
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Inicio</Label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant={"outline"} className={cn("justify-start text-left font-normal w-full h-12")}>
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {moment(startDate).format('D MMM')}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={startDate} onSelect={setStartDate} initialFocus /></PopoverContent>
                                </Popover>
                                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="h-12" />
                            </div>
                            <div className="space-y-2">
                                <Label>Fin</Label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant={"outline"} className={cn("justify-start text-left font-normal w-full h-12")}>
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {moment(endDate).format('D MMM')}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={endDate} onSelect={setEndDate} initialFocus /></PopoverContent>
                                </Popover>
                                <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="h-12" />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold text-[#05261A] border-b pb-2 flex items-center gap-2">
                            <Car className="h-5 w-5" /> Transporte
                        </h3>
                        <div className="space-y-2">
                            <Label>Método de Entrada</Label>
                            <Select onValueChange={setEntryMethod} defaultValue={entryMethod}>
                                <SelectTrigger className="h-12">
                                    <SelectValue placeholder="Selecciona método" />
                                </SelectTrigger>
                                <SelectContent>
                                    {ENTRY_METHODS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>

                        {entryMethod !== 'Peatón' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-200">
                                <div className="space-y-2">
                                    <Label htmlFor="plates">Placas *</Label>
                                    <Input id="plates" placeholder="ABC-123" required value={vehiclePlates} onChange={(e) => setVehiclePlates(e.target.value.toUpperCase())} className="h-12 uppercase font-mono" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Color *</Label>
                                    <Select onValueChange={setVehicleColor} value={vehicleColor}>
                                        <SelectTrigger className="h-12"><SelectValue placeholder="Color" /></SelectTrigger>
                                        <SelectContent>
                                            {VEHICLE_COLORS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        )}
                    </div>

                    <Button type="submit" className="w-full bg-[#05261A] text-[#E0F252] hover:bg-[#0a3d2b] h-14 text-lg font-bold shadow-md" disabled={step === 'loading'}>
                        {step === 'loading' && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
                        Enviar Solicitud
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}

// Componente de Página Principal que envuelve todo
export default function VisitaPage() {
    return (
        <Suspense fallback={
            <div className="flex h-screen w-full items-center justify-center bg-gray-100 p-4">
                <Loader2 className="h-12 w-12 animate-spin text-[#05261A]" />
            </div>
        }>
            <div className="flex min-h-screen w-full items-center justify-center bg-gray-100 p-4">
                <VisitPageContent />
            </div>
        </Suspense>
    );
}