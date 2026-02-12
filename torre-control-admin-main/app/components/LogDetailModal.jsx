"use client";
import React from 'react';
import moment from 'moment';
import 'moment/locale/es';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Label } from '@/components/ui/label';

// Componente de ayuda para mostrar una fila de detalles
const DetailRow = ({ label, value, isMissing = false }) => (
    <div className="flex justify-between py-2 border-b border-gray-100">
        <span className="text-sm font-medium text-gray-500">{label}</span>
        <span className={`text-sm text-right ${isMissing ? 'text-gray-400 italic' : 'text-gray-900 font-medium'}`}>
            {isMissing ? 'N/A' : value}
        </span>
    </div>
);

// Componente de ayuda para mostrar fotos
const PhotoThumbnail = ({ label, url }) => (
    <div className="flex flex-col items-center">
        <a href={url} target="_blank" rel="noopener noreferrer">
            <img src={url} alt={label} className="w-24 h-24 object-cover rounded-md border-2 border-gray-200" />
        </a>
        <Label className="text-xs text-gray-500 mt-1">{label}</Label>
    </div>
);

export default function LogDetailModal({ entry, onClose }) {
    if (!entry) return null;

    // Determinar el tipo de entrada para mostrar los datos correctos
    const isFreeAccess = entry.logType === 'freeAccess';
    const isVisit = entry.logType === 'visit';
    const isColono = entry.logType === 'colono';
    const isRejected = entry.action === 'rejected';

    const statusBadge = (status) => {
        if (isRejected) return <Badge variant="destructive">Rechazado</Badge>;
        if (status === 'activo') return <Badge className="bg-green-100 text-green-800">Activo</Badge>;
        if (status === 'finalizado') return <Badge variant="secondary">Finalizado</Badge>;
        return <Badge variant="outline">{status}</Badge>;
    };

    return (
        <Dialog open={true} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Detalles del Registro de Acceso</DialogTitle>
                    <DialogDescription>
                        {isFreeAccess ? `Acceso Libre: ${entry.name}` : `Visita a: ${entry.propertyAddress}`}
                    </DialogDescription>
                </DialogHeader>

                <div className="py-4 space-y-4">
                    <div className="flex justify-between items-center">
                        <div className="flex flex-col">
                            <Label className="text-xs">Estado</Label>
                            {statusBadge(entry.status)}
                        </div>
                        <div className="flex flex-col items-end">
                            <Label className="text-xs">Guardia que registró</Label>
                            <span className="text-sm font-medium">{entry.guardName || 'N/A'}</span>
                        </div>
                    </div>

                    <Separator />

                    {/* Detalles Específicos de Acceso Libre */}
                    {isFreeAccess && (
                        <div className="space-y-2">
                            <DetailRow label="Proveedor" value={entry.name} />
                            <DetailRow label="Empresa" value={entry.company} />
                            <DetailRow label="Identificación" value={entry.identification} />
                            <DetailRow label="Teléfono" value={entry.phone || 'N/A'} isMissing={!entry.phone} />
                            <DetailRow label="Motivo" value={entry.reason} />
                            <DetailRow label="Vehículo" value={entry.vehicleInfo || 'N/A'} isMissing={!entry.vehicleInfo} />
                            <DetailRow label="Placas" value={entry.vehiclePlates || 'N/A'} isMissing={!entry.vehiclePlates} />
                            <DetailRow label="Entrada" value={moment(entry.entryTime?.toDate()).format('lll')} />
                            <DetailRow label="Salida" value={entry.exitTime ? moment(entry.exitTime.toDate()).format('lll') : 'Aún dentro'} isMissing={!entry.exitTime} />

                            {entry.companionNames && entry.companionNames.length > 0 && (
                                <DetailRow label="Acompañantes" value={entry.companionNames.join(', ')} />
                            )}
                            {entry.equipmentDetails && (
                                <DetailRow label="Equipo" value={entry.equipmentDetails} />
                            )}

                            <div className="flex gap-4 pt-4 justify-center">
                                {entry.identificationPhotoUrl && <PhotoThumbnail label="Foto de ID" url={entry.identificationPhotoUrl} />}
                                {entry.vehiclePhotoUrl && <PhotoThumbnail label="Foto de Vehículo" url={entry.vehiclePhotoUrl} />}
                                {entry.equipmentPhotoUrl && <PhotoThumbnail label="Foto de Equipo" url={entry.equipmentPhotoUrl} />}
                            </div>
                        </div>
                    )}

                    {/* Detalles Específicos de Visita/Colono */}
                    {(isVisit || isColono) && (
                        <div className="space-y-2">
                            <DetailRow label="Persona" value={entry.visitorName} />
                            <DetailRow label="Tipo de Acceso" value={entry.logType} />
                            <DetailRow label="Propiedad" value={entry.propertyAddress} />
                            <DetailRow label="Fecha" value={moment(entry.timestamp?.toDate()).format('lll')} />
                            {entry.vehiclePhotoUrl && (
                                <div className="pt-4 flex justify-center">
                                    <PhotoThumbnail label="Foto de Vehículo" url={entry.vehiclePhotoUrl} />
                                </div>
                            )}
                            {isRejected && (
                                <DetailRow label="Motivo Rechazo" value={entry.rejectionReason} />
                            )}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}