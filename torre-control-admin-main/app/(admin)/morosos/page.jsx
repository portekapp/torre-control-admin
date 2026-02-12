"use client";
import { deleteDoc, doc } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useMemo, useState } from 'react';
import { db } from '@/app/utils/firebaseClient';
// 1. IMPORTAR EL HOOK DE AUTH PARA SABER EL ROL
import { useAuth } from '@/app/contexts/AuthContext';
import { useTenantQuery } from '@/app/hooks/useTenantQuery';

// --- Componentes de Shadcn UI y Lucide Icons ---
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuCheckboxItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MoreHorizontal, PlusCircle, Trash, Edit, Hourglass, CheckCircle, ShieldCheck, Bell, UserX, Building2 } from 'lucide-react';

// --- Componente Personalizado ---
import DelinquentForm from '@/app/components/DelinquentForm';

moment.locale('es');

// --- FUNCIÓN AUXILIAR PARA OBTENER LOS ESTILOS Y TEXTO DEL BADGE ---
const getStatusBadge = (status) => {
    switch (status) {
        case 'pending':
            return { text: 'Pendiente', variant: 'destructive', icon: <Hourglass className="mr-1 h-3 w-3" /> };
        case 'paid':
            return { text: 'Pagado', variant: 'default', className: 'bg-green-600 hover:bg-green-700 text-white border-transparent', icon: <CheckCircle className="mr-1 h-3 w-3" /> };
        case 'resolved':
            return { text: 'Resuelto', variant: 'secondary', icon: <ShieldCheck className="mr-1 h-3 w-3" /> };
        default:
            return { text: status, variant: 'outline', icon: null };
    }
};

export default function MorososPage() {
    const { user } = useAuth(); // Obtener usuario para verificar rol
    const isSuperAdmin = user?.role === 'admin'; // Flag para lógica condicional

    // Usar el hook de tenant para filtrar automáticamente
    const [sanctionsSnapshot, loading] = useTenantQuery('sanctions', null);

    const [filter, setFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('pending');
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 7;
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [selectedDelinquent, setSelectedDelinquent] = useState(null);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [delinquentToDelete, setDelinquentToDelete] = useState(null);

    const filteredAndPaginatedSanctions = useMemo(() => {
        if (!sanctionsSnapshot) return { data: [], totalPages: 0 };

        const allSanctions = sanctionsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        const filtered = allSanctions.filter(sanc => {
            const searchMatch = sanc.propertyAddress?.toLowerCase().includes(filter.toLowerCase()) ||
                sanc.reason?.toLowerCase().includes(filter.toLowerCase()) ||
                // Permitir buscar por fraccionamiento si es Super Admin
                (isSuperAdmin && sanc.fraccionamientoName?.toLowerCase().includes(filter.toLowerCase()));

            const statusMatch = statusFilter === 'all' || sanc.status === statusFilter;
            return searchMatch && statusMatch;
        });

        const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
        const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
        const data = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);

        return { data, totalPages };
    }, [sanctionsSnapshot, filter, statusFilter, currentPage, isSuperAdmin]);

    const handleEdit = (delinquent) => { setSelectedDelinquent(delinquent); setIsFormModalOpen(true); };
    const handleAddNew = () => { setSelectedDelinquent(null); setIsFormModalOpen(true); };
    const confirmDelete = (delinquent) => { setDelinquentToDelete(delinquent); setIsDeleteDialogOpen(true); };

    const handleDelete = async () => {
        if (!delinquentToDelete) return;
        try {
            await deleteDoc(doc(db, "sanctions", delinquentToDelete.id));
        } catch (err) {
            console.error(err);
        } finally {
            setIsDeleteDialogOpen(false);
            setDelinquentToDelete(null);
        }
    };

    return (
        <TooltipProvider>
            <div className="w-full space-y-4">
                {isFormModalOpen && (
                    <DelinquentForm
                        delinquent={selectedDelinquent}
                        onClose={() => setIsFormModalOpen(false)}
                    />
                )}

                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <div>
                                <CardTitle>Gestión de Sanciones</CardTitle>
                                <CardDescription>Registra y da seguimiento a todas las incidencias de las propiedades.</CardDescription>
                            </div>
                            <Button onClick={handleAddNew}>
                                <PlusCircle className="mr-2 h-4 w-4" /> Registrar Incidencia
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-4 mb-4">
                            <Input
                                placeholder={isSuperAdmin ? "Buscar por propiedad, motivo o fraccionamiento..." : "Buscar por propiedad o motivo..."}
                                value={filter}
                                onChange={(e) => setFilter(e.target.value)}
                                className="max-w-sm"
                            />
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild><Button variant="outline">Estado: <span className="capitalize ml-2">{statusFilter === 'all' ? 'Todos' : getStatusBadge(statusFilter).text}</span></Button></DropdownMenuTrigger>
                                <DropdownMenuContent>
                                    <DropdownMenuCheckboxItem checked={statusFilter === 'pending'} onCheckedChange={() => setStatusFilter('pending')}>Pendientes</DropdownMenuCheckboxItem>
                                    <DropdownMenuCheckboxItem checked={statusFilter === 'paid'} onCheckedChange={() => setStatusFilter('paid')}>Pagadas</DropdownMenuCheckboxItem>
                                    <DropdownMenuCheckboxItem checked={statusFilter === 'resolved'} onCheckedChange={() => setStatusFilter('resolved')}>Resueltas</DropdownMenuCheckboxItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuCheckboxItem checked={statusFilter === 'all'} onCheckedChange={() => setStatusFilter('all')}>Todas</DropdownMenuCheckboxItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        {/* COLUMNA EXTRA PARA SUPER ADMIN */}
                                        {isSuperAdmin && <TableHead>Fraccionamiento</TableHead>}
                                        <TableHead>Propiedad</TableHead>
                                        <TableHead>Motivo</TableHead>
                                        <TableHead>Consecuencias</TableHead>
                                        <TableHead>Estado</TableHead>
                                        <TableHead>Fecha Falta</TableHead>
                                        <TableHead>Alertas</TableHead>
                                        <TableHead className="text-right">Acciones</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {loading ? Array.from({ length: ITEMS_PER_PAGE }).map((_, i) => (
                                        <TableRow key={i}><TableCell colSpan={isSuperAdmin ? 8 : 7}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                                    )) : filteredAndPaginatedSanctions.data.length > 0 ? (
                                        filteredAndPaginatedSanctions.data.map((sanc) => {
                                            const badgeProps = getStatusBadge(sanc.status);
                                            return (
                                                <TableRow key={sanc.id}>
                                                    {/* CELDA EXTRA PARA SUPER ADMIN */}
                                                    {isSuperAdmin && (
                                                        <TableCell>
                                                            <div className="flex items-center gap-2 text-sm text-gray-600">
                                                                <Building2 className="h-3 w-3 text-gray-400" />
                                                                {sanc.fraccionamientoName || <span className="text-xs text-gray-400 italic">No registrado</span>}
                                                            </div>
                                                        </TableCell>
                                                    )}
                                                    <TableCell className="font-medium">{sanc.propertyAddress}</TableCell>
                                                    <TableCell className="text-gray-600 max-w-xs truncate">{sanc.reason}</TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-col">
                                                            {sanc.amount > 0 && <span className="font-semibold">${sanc.amount.toFixed(2)}</span>}
                                                            {sanc.verbalConsequence && <span className="text-xs text-gray-500 italic">{sanc.verbalConsequence}</span>}
                                                            {!sanc.amount && !sanc.verbalConsequence && <span className="text-gray-400">N/A</span>}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={badgeProps.variant} className={badgeProps.className}>{badgeProps.icon}{badgeProps.text}</Badge>
                                                    </TableCell>
                                                    <TableCell className="text-gray-500 text-xs">{moment(sanc.sanctionDate?.toDate()).format('ll')}</TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-2">
                                                            {sanc.notifyGuard && <Tooltip><TooltipTrigger><Bell className="h-4 w-4 text-yellow-600" /></TooltipTrigger><TooltipContent><p>Notificar a Guardia</p></TooltipContent></Tooltip>}
                                                            {sanc.restrictAccess && <Tooltip><TooltipTrigger><UserX className="h-4 w-4 text-red-600" /></TooltipTrigger><TooltipContent><p>Acceso Restringido</p></TooltipContent></Tooltip>}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuItem onClick={() => handleEdit(sanc)}><Edit className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>
                                                                <DropdownMenuItem className="text-red-600" onClick={() => confirmDelete(sanc)}><Trash className="mr-2 h-4 w-4" /> Eliminar</DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    ) : (
                                        <TableRow><TableCell colSpan={isSuperAdmin ? 8 : 7} className="h-24 text-center">No se encontraron registros con los filtros aplicados.</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex items-center justify-end space-x-2 py-4">
                            <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Anterior</Button>
                            <span className="text-sm">Página {currentPage} de {filteredAndPaginatedSanctions.totalPages || 1}</span>
                            <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(filteredAndPaginatedSanctions.totalPages, p + 1))} disabled={currentPage === filteredAndPaginatedSanctions.totalPages || filteredAndPaginatedSanctions.totalPages === 0}>Siguiente</Button>
                        </div>
                    </CardContent>
                </Card>

                <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>¿Estás seguro de que quieres eliminar este registro?</AlertDialogTitle>
                            <AlertDialogDescription>Esta acción no se puede deshacer.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">Sí, eliminar</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </TooltipProvider>
    );
}