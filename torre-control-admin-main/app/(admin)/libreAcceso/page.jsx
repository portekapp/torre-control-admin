"use client";
import { deleteDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useMemo, useState } from 'react';
import { db } from '@/app/utils/firebaseClient';
// 1. IMPORTAR EL HOOK INTELIGENTE
import { useTenantQuery } from '@/app/hooks/useTenantQuery';

// --- Componentes de Shadcn UI y Lucide Icons ---
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MoreHorizontal, PlusCircle, Trash, Edit, LogOut, Search, LogIn, CheckCircle } from 'lucide-react';

// --- Componente Personalizado ---
import FreeAccessForm from '@/app/components/FreeAccessForm';

moment.locale('es');

// --- Función Auxiliar para Badges de Estado ---
const getStatusBadge = (status) => {
    switch (status) {
        case 'activo':
            return <Badge className="bg-green-100 text-green-800 border-green-200"><LogIn className="mr-1 h-3 w-3" />Activo</Badge>;
        case 'finalizado':
            return <Badge variant="secondary"><CheckCircle className="mr-1 h-3 w-3" />Finalizado</Badge>;
        default:
            return <Badge variant="outline">{status}</Badge>;
    }
};

export default function FreeAccessPage() {
    // 2. USAR EL HOOK DE TENANT
    // Esto filtra automáticamente por fraccionamientoId si es necesario
    // Ordenamos por 'createdAt' descendente para ver lo más reciente primero
    const [entriesSnapshot, loading, error] = useTenantQuery('freeAccess', null);

    // Estados para filtros y paginación
    const [filter, setFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('activo'); // Por defecto, mostrar solo los que están DENTRO
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 10;

    // Estados para modales
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [selectedEntry, setSelectedEntry] = useState(null);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [itemToFinalize, setItemToFinalize] = useState(null);

    const filteredAndPaginatedEntries = useMemo(() => {
        if (!entriesSnapshot) return { data: [], totalPages: 0 };

        const allEntries = entriesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        const filtered = allEntries.filter(entry => {
            const searchMatch = entry.name?.toLowerCase().includes(filter.toLowerCase()) ||
                entry.company?.toLowerCase().includes(filter.toLowerCase()) ||
                entry.vehiclePlates?.toLowerCase().includes(filter.toLowerCase());
            const statusMatch = statusFilter === 'all' || entry.status === statusFilter;
            return searchMatch && statusMatch;
        });

        const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
        const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
        const data = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);

        return { data, totalPages };
    }, [entriesSnapshot, filter, statusFilter, currentPage]);

    // --- Handlers de Acciones ---
    const handleEdit = (entry) => { setSelectedEntry(entry); setIsFormModalOpen(true); };
    const handleAddNew = () => { setSelectedEntry(null); setIsFormModalOpen(true); };

    const confirmFinalize = (entry) => {
        setItemToFinalize(entry);
        setIsAlertOpen(true);
    };

    const handleFinalize = async () => {
        if (!itemToFinalize) return;
        try {
            await updateDoc(doc(db, "freeAccess", itemToFinalize.id), {
                status: 'finalizado',
                exitTime: serverTimestamp()
            });
        } catch (err) {
            console.error(err);
        } finally {
            setIsAlertOpen(false);
            setItemToFinalize(null);
        }
    };

    return (
        <div className="w-full space-y-4">
            {isFormModalOpen && (
                <FreeAccessForm
                    entry={selectedEntry}
                    onClose={() => setIsFormModalOpen(false)}
                    onSave={() => { }} // useCollection se actualiza solo
                />
            )}

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle>Control de Acceso Libre</CardTitle>
                            <CardDescription>Gestión de proveedores y servicios en áreas comunes.</CardDescription>
                        </div>
                        <Button onClick={handleAddNew}>
                            <PlusCircle className="mr-2 h-4 w-4" /> Registrar Entrada
                        </Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center gap-4 mb-4">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                            <Input
                                placeholder="Buscar por nombre, empresa, placas..."
                                value={filter}
                                onChange={(e) => setFilter(e.target.value)}
                                className="pl-10 max-w-sm"
                            />
                        </div>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline">
                                    Estado: <span className="capitalize ml-2">{statusFilter === 'all' ? 'Todos' : (statusFilter === 'activo' ? 'Activos' : 'Finalizados')}</span>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                                <DropdownMenuCheckboxItem checked={statusFilter === 'activo'} onCheckedChange={() => setStatusFilter('activo')}>Activos (Dentro)</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={statusFilter === 'finalizado'} onCheckedChange={() => setStatusFilter('finalizado')}>Finalizados (Fuera)</DropdownMenuCheckboxItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuCheckboxItem checked={statusFilter === 'all'} onCheckedChange={() => setStatusFilter('all')}>Todos</DropdownMenuCheckboxItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Proveedor / Empresa</TableHead>
                                    <TableHead>Vehículo</TableHead>
                                    <TableHead>Motivo</TableHead>
                                    <TableHead>Registró (Guardia)</TableHead>
                                    <TableHead>Fecha de Ingreso</TableHead>
                                    <TableHead>Estado</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? Array.from({ length: ITEMS_PER_PAGE }).map((_, i) => (
                                    <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                                )) : filteredAndPaginatedEntries.data.length > 0 ? (
                                    filteredAndPaginatedEntries.data.map((entry) => (
                                        <TableRow key={entry.id}>
                                            <TableCell className="font-medium">
                                                <div>{entry.name}</div>
                                                <div className="text-xs text-gray-500">{entry.company}</div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="text-sm">{entry.vehiclePlates || 'N/A'}</div>
                                                <div className="text-xs text-gray-500">{entry.vehicleInfo || 'Sin detalles'}</div>
                                            </TableCell>
                                            <TableCell className="text-gray-600 max-w-xs truncate">{entry.reason}</TableCell>
                                            <TableCell className="text-gray-500 text-xs">{entry.guardName}</TableCell>
                                            <TableCell className="text-gray-500 text-xs">{entry.entryTime ? moment(entry.entryTime.toDate()).format('lll') : '-'}</TableCell>
                                            <TableCell>{getStatusBadge(entry.status)}</TableCell>
                                            <TableCell className="text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        {entry.status === 'activo' && (
                                                            <DropdownMenuItem className="text-red-600" onClick={() => confirmFinalize(entry)}>
                                                                <LogOut className="mr-2 h-4 w-4" /> Registrar Salida
                                                            </DropdownMenuItem>
                                                        )}
                                                        <DropdownMenuItem onClick={() => handleEdit(entry)}><Edit className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow><TableCell colSpan={7} className="h-24 text-center">No se encontraron registros.</TableCell></TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                    <div className="flex items-center justify-end space-x-2 py-4">
                        <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Anterior</Button>
                        <span className="text-sm">Página {currentPage} de {filteredAndPaginatedEntries.totalPages || 1}</span>
                        <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(filteredAndPaginatedEntries.totalPages, p + 1))} disabled={currentPage === filteredAndPaginatedEntries.totalPages || filteredAndPaginatedEntries.totalPages === 0}>Siguiente</Button>
                    </div>
                </CardContent>
            </Card>

            <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Confirmar Salida?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Se registrará la hora de salida para <span className="font-bold">{itemToFinalize?.name}</span> de <span className="font-bold">{itemToFinalize?.company}</span>.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleFinalize} className="bg-red-600 hover:bg-red-700">Sí, Registrar Salida</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}