"use client";
import { createUserWithEmailAndPassword, getAuth } from 'firebase/auth';
import { doc, setDoc, collection, query, orderBy } from 'firebase/firestore';
import Papa from 'papaparse';
import React, { useState, useEffect } from 'react';
import { db } from '../utils/firebaseClient';

// --- 1. IMPORTACIONES DE CONTEXTO Y HOOKS ---
import { useAuth } from '@/app/contexts/AuthContext';
import { useCollection } from 'react-firebase-hooks/firestore';

// --- 2. IMPORTACIONES ADICIONALES PARA LA APP SECUNDARIA ---
import { initializeApp, deleteApp } from 'firebase/app';
import { firebaseConfig } from '../utils/firebaseClient';

// --- UI Components ---
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { AlertCircle, CheckCircle, UserPlus, Building2 } from "lucide-react";

const REQUIRED_HEADERS = ['name', 'email', 'password', 'role'];
const VALID_ROLES = ['colono', 'guardia', 'admin', 'trabajador'];

export default function UserBulkUploadModal({ onClose, onComplete }) {
    // --- LÓGICA MULTI-TENANT ---
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    // Estado para el fraccionamiento seleccionado
    const [selectedFraccionamiento, setSelectedFraccionamiento] = useState('');

    // Si es Super Admin, cargar lista de fraccionamientos
    const [fraccionamientosSnapshot] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    // Asignar automáticamente si es Admin Local
    useEffect(() => {
        if (!isSuperAdmin && user?.fraccionamientoId) {
            setSelectedFraccionamiento(user.fraccionamientoId);
        }
    }, [isSuperAdmin, user]);

    const [currentStep, setCurrentStep] = useState(1);
    const [file, setFile] = useState(null);
    const [parsedData, setParsedData] = useState([]);
    const [error, setError] = useState('');
    const [uploadProgress, setUploadProgress] = useState(0);
    const [results, setResults] = useState({ success: 0, failed: 0, errors: [] });

    const handleFileChange = (e) => {
        setError('');

        // Validación: Debe haber un fraccionamiento seleccionado
        if (!selectedFraccionamiento) {
            setError("Por favor, selecciona un fraccionamiento antes de subir el archivo.");
            e.target.value = null; // Reset del input
            return;
        }

        const selectedFile = e.target.files[0];
        if (selectedFile) {
            if (selectedFile.type !== 'text/csv') {
                setError('Formato de archivo no válido. Por favor, sube un archivo .csv');
                return;
            }
            setFile(selectedFile);
            parseCsv(selectedFile);
        }
    };

    const parseCsv = (fileToParse) => {
        Papa.parse(fileToParse, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                const headers = results.meta.fields;
                const hasRequiredHeaders = REQUIRED_HEADERS.every(h => headers.includes(h));
                if (!hasRequiredHeaders) {
                    setError(`El archivo no tiene las cabeceras requeridas: ${REQUIRED_HEADERS.join(', ')}`);
                    return;
                }
                const validData = results.data.filter(row => row.name && row.email && row.password && row.role && VALID_ROLES.includes(row.role));
                if (validData.length !== results.data.length) {
                    setError('Algunas filas tienen datos faltantes o roles no válidos y serán ignoradas.');
                }
                setParsedData(validData);
                setCurrentStep(2);
            },
            error: (err) => setError(`Error al leer el archivo: ${err.message}`)
        });
    };

    const handleUpload = async () => {
        setCurrentStep(3);
        let successCount = 0;
        let failedCount = 0;
        let errorDetails = [];
        const total = parsedData.length;

        // --- CREAR INSTANCIA SECUNDARIA DE FIREBASE ---
        const secondaryAppName = `bulk-user-creation-${Date.now()}`;
        const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
        const secondaryAuth = getAuth(secondaryApp);

        try {
            for (let i = 0; i < total; i++) {
                const row = parsedData[i];
                try {
                    // Crear usuario en Auth
                    const userCredential = await createUserWithEmailAndPassword(secondaryAuth, row.email, row.password);
                    const newUser = userCredential.user;

                    // Guardar en Firestore con el fraccionamientoId
                    await setDoc(doc(db, "users", newUser.uid), {
                        name: row.name,
                        email: row.email,
                        role: row.role,
                        fraccionamientoId: selectedFraccionamiento, // Asignación del Tenant
                        propertyIds: [], // Arrays vacíos por defecto
                        houseNumbers: [],
                        createdAt: new Date(),
                    });
                    successCount++;
                } catch (err) {
                    failedCount++;
                    errorDetails.push(`Fila ${i + 2}: ${row.email} - ${err.code}`);
                    console.error(`Error en fila ${i + 2}:`, err);
                }
                setUploadProgress(((i + 1) / total) * 100);
            }
        } finally {
            // Limpiar instancia
            await deleteApp(secondaryApp);
            setResults({ success: successCount, failed: failedCount, errors: errorDetails });
            setCurrentStep(4);
        }
    };

    const downloadTemplate = () => {
        const csvContent = "data:text/csv;charset=utf-8,"
            + REQUIRED_HEADERS.join(',')
            + '\n"Juan Perez","juan@ejemplo.com","password123","colono"'
            + '\n"Maria Garcia","maria@ejemplo.com","password456","guardia"';
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "plantilla_usuarios.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const resetState = () => {
        setCurrentStep(1);
        setFile(null);
        setParsedData([]);
        setError('');
        setUploadProgress(0);
        setResults({ success: 0, failed: 0, errors: [] });
        // Si es Admin Local, el fraccionamiento se mantiene, si es Super Admin se puede resetear o mantener
        if (isSuperAdmin) setSelectedFraccionamiento('');
        onComplete();
        onClose();
    };

    return (
        <Dialog open={true} onOpenChange={resetState}>
            <DialogContent className="sm:max-w-[700px]">
                <DialogHeader>
                    <DialogTitle>Importación Masiva de Usuarios</DialogTitle>
                    <DialogDescription>
                        Sube un archivo CSV para registrar múltiples usuarios a la vez.
                    </DialogDescription>
                </DialogHeader>

                {currentStep === 1 && (
                    <div className="py-4 space-y-6">
                        {/* SELECTOR DE FRACCIONAMIENTO (Solo Super Admin) */}
                        {isSuperAdmin && (
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2">
                                    <Building2 className="h-4 w-4" /> Asignar a Fraccionamiento *
                                </Label>
                                <Select value={selectedFraccionamiento} onValueChange={setSelectedFraccionamiento}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Selecciona un fraccionamiento" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {fraccionamientosSnapshot?.docs.map(doc => (
                                            <SelectItem key={doc.id} value={doc.id}>{doc.data().name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        <div className="flex flex-col items-center justify-center w-full p-8 border-2 border-dashed rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
                            <UserPlus className="h-12 w-12 text-gray-400" />
                            <p className="mt-4 text-sm text-gray-600 font-medium">
                                {selectedFraccionamiento || !isSuperAdmin ? "Carga tu archivo CSV aquí" : "Selecciona un fraccionamiento primero"}
                            </p>
                            <Input
                                id="csv-upload"
                                type="file"
                                accept=".csv"
                                onChange={handleFileChange}
                                className="mt-4 max-w-xs"
                                disabled={!selectedFraccionamiento}
                            />
                        </div>

                        <div className="flex justify-between items-center">
                            <Button variant="link" onClick={downloadTemplate} className="text-blue-600 p-0 h-auto">
                                Descargar plantilla de ejemplo
                            </Button>
                        </div>

                        {error && <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
                    </div>
                )}

                {currentStep === 2 && (
                    <div className="py-4 space-y-4">
                        <h3 className="font-semibold">Paso 2: Validar y Previsualizar Datos</h3>
                        <p className="text-sm text-gray-500">Se han encontrado {parsedData.length} registros válidos. Revisa la previsualización.</p>
                        {error && <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
                        <div className="rounded-md border max-h-64 overflow-y-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nombre</TableHead>
                                        <TableHead>Email</TableHead>
                                        <TableHead>Rol</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {parsedData.slice(0, 5).map((row, i) => (
                                        <TableRow key={i}><TableCell>{row.name}</TableCell><TableCell>{row.email}</TableCell><TableCell>{row.role}</TableCell></TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex justify-end gap-2">
                            <Button variant="outline" onClick={() => setCurrentStep(1)}>Cancelar</Button>
                            <Button onClick={handleUpload}>Confirmar e Importar</Button>
                        </div>
                    </div>
                )}

                {currentStep === 3 && (
                    <div className="py-4 text-center space-y-4">
                        <h3 className="font-semibold">Paso 3: Creando Usuarios...</h3>
                        <p className="text-sm text-gray-500">Por favor, espera. Esto puede tardar varios minutos.</p>
                        <Progress value={uploadProgress} className="w-full" />
                        <p>{Math.round(uploadProgress)}%</p>
                    </div>
                )}

                {currentStep === 4 && (
                    <div className="py-4 text-center space-y-4">
                        <CheckCircle className="h-12 w-12 text-green-500 mx-auto" />
                        <h3 className="font-semibold">Proceso Completado</h3>
                        <p className="text-sm text-gray-500">
                            <span className="text-green-600 font-bold">{results.success} usuarios creados.</span><br />
                            <span className="text-red-600 font-bold">{results.failed} usuarios fallaron.</span>
                        </p>
                        {results.errors.length > 0 && (
                            <div className="text-left text-xs text-gray-500 bg-gray-100 p-2 rounded-md max-h-32 overflow-y-auto">
                                <h4 className="font-bold mb-1">Detalles de errores:</h4>
                                {results.errors.map((e, i) => <p key={i}>{e}</p>)}
                            </div>
                        )}
                        <Button onClick={resetState}>Finalizar</Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}