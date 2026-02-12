"use client";
import React, { useMemo, useState, useEffect } from 'react';
import {
    collection,
    query,
    where,
    orderBy,
    doc,
    updateDoc,
    serverTimestamp,
    getDocs,
    Timestamp
} from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import { useCollection } from 'react-firebase-hooks/firestore';
import { db } from '@/app/utils/firebaseClient';
import { useAuth } from '@/app/contexts/AuthContext';

// --- Componentes de Shadcn UI ---
import { Badge } from "@/components/ui/badge";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
// --- Iconos ---
import { MoreHorizontal, Search, Calendar as CalendarIcon, CheckCircle, LogIn, LogOut, HardHat, User, XCircle, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// --- Componentes Personalizados ---
import LogDetailModal from '@/app/components/LogDetailModal';
import DataPurgeButton from '@/app/components/DataPurgeButton';

moment.locale('es');

// Función auxiliar para iconos
const getActionIcon = (entry) => {
    if (entry.action === 'rejected') return <XCircle className="h-4 w-4 text-red-500" />;
    if (entry.logType === 'freeAccess') {
        if (entry.status === 'activo') return <LogIn className="h-4 w-4 text-green-500" />;
        return <LogOut className="h-4 w-4 text-gray-400" />;
    }
    if (entry.logType === 'colono') return <User className="h-4 w-4 text-blue-500" />;
    if (entry.logType === 'visit') {
        if (entry.action === 'exit') return <LogOut className="h-4 w-4 text-gray-400" />;
        return <LogIn className="h-4 w-4 text-green-500" />;
    }
    return <CheckCircle className="h-4 w-4 text-gray-400" />;
};

// Función auxiliar para badges
const getStatusBadge = (entry) => {
    if (entry.action === 'rejected') return <Badge variant="destructive">Rechazado</Badge>;
    if (entry.logType === 'freeAccess') {
        if (entry.status === 'activo') return <Badge className="bg-green-100 text-green-800 border-green-200">Activo</Badge>;
        return <Badge variant="secondary">Finalizado</Badge>;
    }
    return <Badge variant="outline">Histórico</Badge>;
};

// Función para verificar si una fecha está dentro del rango
const isDateInRange = (timestamp, startDate, endDate) => {
    if (!timestamp || !timestamp.toDate) return false;

    const entryDate = timestamp.toDate();
    const entryStartOfDay = new Date(entryDate);
    entryStartOfDay.setHours(0, 0, 0, 0);

    const entryEndOfDay = new Date(entryDate);
    entryEndOfDay.setHours(23, 59, 59, 999);

    return entryDate >= startDate && entryDate <= endDate;
};

export default function BitacoraPage() {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    // 1. CONFIGURACIÓN DE FECHAS
    const [date, setDate] = useState(new Date());
    const [dateRange, setDateRange] = useState({ start: null, end: null });

    // Actualizar el rango de fechas cuando cambia la fecha seleccionada
    useEffect(() => {
        const start = new Date(date);
        start.setHours(0, 0, 0, 0);

        const end = new Date(date);
        end.setHours(23, 59, 59, 999);

        setDateRange({ start, end });
    }, [date]);

    // 2. CARGAR FRACCIONAMIENTOS (Solo Super Admin)
    const [fraccionamientosSnapshot] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    const fraccionamientos = useMemo(() => {
        return fraccionamientosSnapshot?.docs.map(doc => ({ id: doc.id, ...doc.data() })) || [];
    }, [fraccionamientosSnapshot]);

    const getFraccionamientoName = (id) => {
        const found = fraccionamientos.find(f => f.id === id);
        return found ? found.name : 'Desconocido';
    };

    // 3. CONSULTAS SIN FILTRO DE FECHA EN FIRESTORE
    const accessLogsQuery = useMemo(() => {
        if (!user) return null;
        return query(
            collection(db, 'accessLogs'),
            where('fraccionamientoId', '==', user.fraccionamientoId)
        );
    }, [user]);

    const freeAccessQuery = useMemo(() => {
        if (!user) return null;
        return query(
            collection(db, 'freeAccess'),
            where('fraccionamientoId', '==', user.fraccionamientoId)
        );
    }, [user]);

    // 4. EJECUTAR CONSULTAS
    const [accessLogs, loadingLogs] = useCollection(accessLogsQuery);
    const [freeAccessLogs, loadingFreeAccess] = useCollection(freeAccessQuery);

    // ESTADOS UI
    const [filter, setFilter] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [fraccionamientoFilter, setFraccionamientoFilter] = useState('all'); // Filtro Super Admin

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedEntry, setSelectedEntry] = useState(null);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [itemToFinalize, setItemToFinalize] = useState(null);

    const loading = loadingLogs || loadingFreeAccess;

    // 5. UNIFICAR Y FILTRAR DATOS (con filtro de fecha en el cliente)
    const unifiedAndFilteredLogs = useMemo(() => {
        if (loading || !accessLogs || !freeAccessLogs) return [];

        // Normalizar accessLogs
        const normalizedLogs = accessLogs.docs.map(doc => ({
            id: doc.id,
            logType: doc.data().action?.includes('colono') ? 'colono' : 'visit',
            name: doc.data().visitorName,
            propertyAddress: doc.data().propertyAddress,
            guardName: doc.data().guardName || 'N/A',
            time: doc.data().timestamp,
            action: doc.data().action,
            fraccionamientoId: doc.data().fraccionamientoId,
            ...doc.data()
        }));

        // Normalizar freeAccessLogs
        const normalizedFreeAccess = freeAccessLogs.docs.map(doc => ({
            id: doc.id,
            logType: 'freeAccess',
            name: doc.data().name,
            propertyAddress: `Áreas Comunes (${doc.data().company})`,
            guardName: doc.data().guardName || 'N/A',
            time: doc.data().entryTime,
            action: doc.data().status === 'activo' ? 'allowed' : 'exit',
            fraccionamientoId: doc.data().fraccionamientoId,
            ...doc.data()
        }));

        let allLogs = [...normalizedLogs, ...normalizedFreeAccess];

        // Aplicar filtro de fecha en el CLIENTE
        if (dateRange.start && dateRange.end) {
            allLogs = allLogs.filter(log => {
                return isDateInRange(log.time, dateRange.start, dateRange.end);
            });
        }

        // Filtros de Cliente (texto y tipo)
        allLogs = allLogs.filter(log => {
            const searchMatch = (
                log.name?.toLowerCase().includes(filter.toLowerCase()) ||
                log.propertyAddress?.toLowerCase().includes(filter.toLowerCase()) ||
                log.guardName?.toLowerCase().includes(filter.toLowerCase())
            );

            const typeMatch = typeFilter === 'all' || log.logType === typeFilter;

            // Filtro de Fraccionamiento (Solo afecta visualización de Super Admin)
            const fracMatch = isSuperAdmin
                ? (fraccionamientoFilter === 'all' || log.fraccionamientoId === fraccionamientoFilter)
                : true;

            return searchMatch && typeMatch && fracMatch;
        });

        return allLogs;
    }, [
        accessLogs,
        freeAccessLogs,
        filter,
        typeFilter,
        fraccionamientoFilter,
        loading,
        isSuperAdmin,
        dateRange.start,
        dateRange.end
    ]);

    const handleViewDetails = (entry) => {
        setSelectedEntry(entry);
        setIsModalOpen(true);
    };

    const handleRegisterExit = (entry) => {
        setItemToFinalize(entry);
        setIsAlertOpen(true);
    };

    const confirmExit = async () => {
        if (!itemToFinalize) return;
        try {
            await updateDoc(doc(db, "freeAccess", itemToFinalize.id), {
                status: 'finalizado',
                exitTime: serverTimestamp()
            });
        } catch (err) {
            console.error("Error al finalizar:", err);
        } finally {
            setIsAlertOpen(false);
            setItemToFinalize(null);
        }
    };

    // Contador de registros para información
    const totalAccessLogs = accessLogs?.docs.length || 0;
    const totalFreeAccessLogs = freeAccessLogs?.docs.length || 0;

    return (
        <TooltipProvider>
            <div className="w-full space-y-4">
                {isModalOpen && <LogDetailModal entry={selectedEntry} onClose={() => setIsModalOpen(false)} />}

                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <div>
                                <CardTitle>Bitácora de Accesos</CardTitle>
                                <CardDescription>
                                    Registro de todas las entradas y salidas del residencial para el día {moment(date).format('LL')}
                                    {!loading && (
                                        <span className="text-xs text-gray-500 ml-2">
                                            ({unifiedAndFilteredLogs.length} registros del día | {totalAccessLogs + totalFreeAccessLogs} totales cargados)
                                        </span>
                                    )}
                                </CardDescription>
                            </div>
                            <DataPurgeButton />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-col md:flex-row gap-4 mb-4">
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                                <Input
                                    placeholder="Buscar por nombre, propiedad o guardia..."
                                    value={filter}
                                    onChange={(e) => setFilter(e.target.value)}
                                    className="pl-10"
                                />
                            </div>

                            {/* SELECTOR DE FRACCIONAMIENTOS (Solo Super Admin) */}
                            {isSuperAdmin && (
                                <Select value={fraccionamientoFilter} onValueChange={setFraccionamientoFilter}>
                                    <SelectTrigger className="w-[200px]">
                                        <SelectValue placeholder="Fraccionamiento" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todos los Fraccionamientos</SelectItem>
                                        {fraccionamientos.map((frac) => (
                                            <SelectItem key={frac.id} value={frac.id}>
                                                {frac.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}

                            <div className="flex gap-2">
                                <Select value={typeFilter} onValueChange={setTypeFilter}>
                                    <SelectTrigger className="w-[150px]">
                                        <SelectValue placeholder="Tipo" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todos</SelectItem>
                                        <SelectItem value="visit">Visita</SelectItem>
                                        <SelectItem value="colono">Colono</SelectItem>
                                        <SelectItem value="freeAccess">Acceso Libre</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant={"outline"} className={cn("w-[240px] justify-start text-left font-normal")}>
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {moment(date).format('LL')}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="end">
                                        <Calendar
                                            mode="single"
                                            selected={date}
                                            onSelect={(d) => d && setDate(d)}
                                            initialFocus
                                            disabled={(date) => date > new Date()}
                                        />
                                    </PopoverContent>
                                </Popover>
                            </div>
                        </div>

                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-[50px]">Tipo</TableHead>
                                        {isSuperAdmin && <TableHead>Fraccionamiento</TableHead>}
                                        <TableHead>Persona</TableHead>
                                        <TableHead>Propiedad / Motivo</TableHead>
                                        <TableHead>Guardia</TableHead>
                                        <TableHead>Fecha y Hora</TableHead>
                                        <TableHead>Estado</TableHead>
                                        <TableHead className="text-right">Acción</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {loading ? (
                                        Array.from({ length: 5 }).map((_, i) => (
                                            <TableRow key={i}><TableCell colSpan={isSuperAdmin ? 8 : 7}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                                        ))
                                    ) : unifiedAndFilteredLogs.length > 0 ? (
                                        unifiedAndFilteredLogs.map((entry) => (
                                            <TableRow key={entry.id}>
                                                <TableCell className="font-medium">
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-transparent">
                                                                {getActionIcon(entry)}
                                                            </Button>
                                                        </TooltipTrigger>
                                                        <TooltipContent><p className="capitalize">{entry.logType}</p></TooltipContent>
                                                    </Tooltip>
                                                </TableCell>

                                                {/* COLUMNA DE FRACCIONAMIENTO (Solo Super Admin) */}
                                                {isSuperAdmin && (
                                                    <TableCell>
                                                        <div className="flex items-center gap-2 text-sm text-gray-600">
                                                            <Building2 className="h-3 w-3 text-gray-400" />
                                                            {entry.fraccionamientoId ? getFraccionamientoName(entry.fraccionamientoId) : <span className="text-xs italic text-gray-400">N/A</span>}
                                                        </div>
                                                    </TableCell>
                                                )}

                                                <TableCell className="font-medium">{entry.name}</TableCell>
                                                <TableCell className="text-gray-600 max-w-xs truncate" title={entry.propertyAddress}>
                                                    {entry.propertyAddress}
                                                </TableCell>
                                                <TableCell className="text-gray-500 text-xs">{entry.guardName}</TableCell>
                                                <TableCell className="text-gray-500 text-xs" title={moment(entry.time?.toDate()).format('LLLL')}>
                                                    {moment(entry.time?.toDate()).format('LLL')}
                                                </TableCell>
                                                <TableCell>{getStatusBadge(entry)}</TableCell>
                                                <TableCell className="text-right flex justify-end gap-2">
                                                    {entry.logType === 'freeAccess' && entry.status === 'activo' && (
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => handleRegisterExit(entry)}>
                                                                    <LogOut className="h-4 w-4" />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent>Registrar salida</TooltipContent>
                                                        </Tooltip>
                                                    )}
                                                    <Button variant="outline" size="sm" onClick={() => handleViewDetails(entry)}>
                                                        Ver Detalles
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={isSuperAdmin ? 8 : 7} className="h-24 text-center text-gray-500">
                                                {dateRange.start ?
                                                    `No se encontraron registros para ${moment(dateRange.start).format('LL')}.`
                                                    : 'Selecciona una fecha para ver los registros.'}
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                {/* Dialogo de Confirmación de Salida */}
                <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>¿Registrar Salida?</AlertDialogTitle>
                            <AlertDialogDescription>
                                Se marcará la hora de salida para <span className="font-bold text-black">{itemToFinalize?.name}</span>.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={confirmExit} className="bg-red-600 hover:bg-red-700">Confirmar Salida</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </TooltipProvider>
    );
}