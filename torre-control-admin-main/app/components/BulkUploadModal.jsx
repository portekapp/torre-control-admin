"use client";
import { addDoc, collection, doc, writeBatch } from 'firebase/firestore';
import Papa from 'papaparse';
import React, { useState } from 'react';
import { db } from '../utils/firebaseClient';

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertCircle, CheckCircle, FileUp, UploadCloud } from "lucide-react";

const REQUIRED_HEADERS = ['address', 'type'];
const MAX_VEHICLES = 5; // Puedes ajustar este número

export default function BulkUploadModal({ onClose }) {
    const [currentStep, setCurrentStep] = useState(1);
    const [file, setFile] = useState(null);
    const [parsedData, setParsedData] = useState([]);
    const [error, setError] = useState('');
    const [uploadProgress, setUploadProgress] = useState(0);

    const handleFileChange = (e) => {
        setError('');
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
                    setError(`El archivo no tiene las cabeceras requeridas. Asegúrate de que contenga: ${REQUIRED_HEADERS.join(', ')}`);
                    return;
                }
                setParsedData(results.data);
                setCurrentStep(2);
            },
            error: (err) => {
                setError(`Error al leer el archivo: ${err.message}`);
            }
        });
    };

    const handleUpload = async () => {
        setCurrentStep(3);
        const batch = writeBatch(db);
        const total = parsedData.length;

        parsedData.forEach((row, index) => {
            const propertyRef = doc(collection(db, 'properties'));

            const vehicles = [];
            for (let i = 1; i <= MAX_VEHICLES; i++) {
                const plate = row[`vehicle${i}_plate`];
                const model = row[`vehicle${i}_model`];
                if (plate || model) {
                    vehicles.push({ plate: plate || '', model: model || '' });
                }
            }

            const dataToSave = {
                address: row.address || '',
                type: row.type || 'Casa',
                vehicles: vehicles,
                owners: []
            };
            batch.set(propertyRef, dataToSave);
            setUploadProgress(((index + 1) / total) * 100);
        });

        try {
            await batch.commit();
            setCurrentStep(4);
        } catch (err) {
            setError(`Error al guardar en la base de datos: ${err.message}`);
            setCurrentStep(5);
        }
    };

    const downloadTemplate = () => {
        let headers = [...REQUIRED_HEADERS];
        for (let i = 1; i <= MAX_VEHICLES; i++) {
            headers.push(`vehicle${i}_plate`);
            headers.push(`vehicle${i}_model`);
        }
        const csvContent = "data:text/csv;charset=utf-8," + headers.join(',') + '\n"Calle Falsa 123","Casa","ABC-123","Nissan Versa","XYZ-789","Ford Lobo"';
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "plantilla_propiedades_con_vehiculos.csv");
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
        onClose();
    };

    return (
        <Dialog open={true} onOpenChange={resetState}>
            <DialogContent className="sm:max-w-[700px]">
                <DialogHeader>
                    <DialogTitle>Importación Masiva de Propiedades</DialogTitle>
                    <DialogDescription>
                        Sube un archivo CSV para registrar múltiples propiedades y sus vehículos.
                    </DialogDescription>
                </DialogHeader>

                {currentStep === 1 && (
                    <div className="py-4 space-y-4">
                        <div className="flex flex-col items-center justify-center w-full p-8 border-2 border-dashed rounded-lg">
                            <UploadCloud className="h-12 w-12 text-gray-400" />
                            <p className="mt-4 text-sm text-gray-500">Arrastra y suelta tu archivo CSV aquí, o haz clic para seleccionar</p>
                            <Input id="csv-upload" type="file" accept=".csv" onChange={handleFileChange} className="mt-4" />
                        </div>
                        <Button variant="link" onClick={downloadTemplate}>Descargar plantilla de ejemplo</Button>
                        {error && <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
                    </div>
                )}

                {currentStep === 2 && (
                    <div className="py-4 space-y-4">
                        <h3 className="font-semibold">Paso 2: Validar y Previsualizar Datos</h3>
                        <p className="text-sm text-gray-500">Se han encontrado {parsedData.length} registros. Revisa la previsualización antes de importar.</p>
                        <div className="rounded-md border max-h-64 overflow-y-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Dirección</TableHead>
                                        <TableHead>Tipo</TableHead>
                                        <TableHead>Vehículos Detectados</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {parsedData.slice(0, 5).map((row, i) => {
                                        let vehicleCount = 0;
                                        for (let j = 1; j <= MAX_VEHICLES; j++) {
                                            if (row[`vehicle${j}_plate`] || row[`vehicle${j}_model`]) vehicleCount++;
                                        }
                                        return (
                                            <TableRow key={i}>
                                                <TableCell>{row.address}</TableCell>
                                                <TableCell>{row.type}</TableCell>
                                                <TableCell>{vehicleCount}</TableCell>
                                            </TableRow>
                                        );
                                    })}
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
                        <h3 className="font-semibold">Paso 3: Importando...</h3>
                        <p className="text-sm text-gray-500">Por favor, espera mientras se guardan las propiedades.</p>
                        <Progress value={uploadProgress} className="w-full" />
                        <p>{Math.round(uploadProgress)}%</p>
                    </div>
                )}

                {currentStep === 4 && (
                    <div className="py-4 text-center space-y-4">
                        <CheckCircle className="h-12 w-12 text-green-500 mx-auto" />
                        <h3 className="font-semibold">¡Importación Exitosa!</h3>
                        <p className="text-sm text-gray-500">Se han importado {parsedData.length} nuevas propiedades.</p>
                        <Button onClick={resetState}>Finalizar</Button>
                    </div>
                )}

                {currentStep === 5 && (
                    <div className="py-4 space-y-4">
                        <Alert variant="destructive">
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle>Error en la Importación</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                        <Button onClick={resetState}>Cerrar</Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}