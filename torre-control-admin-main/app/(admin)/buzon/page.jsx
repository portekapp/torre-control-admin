"use client";
import { collection, deleteDoc, doc, orderBy, query, updateDoc } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useMemo, useState } from 'react';
import { useCollection } from 'react-firebase-hooks/firestore';
import { db } from '@/app/utils/firebaseClient';

// 1. IMPORTAR EL HOOK DE TENANT Y AUTH
import { useTenantQuery } from '@/app/hooks/useTenantQuery';
import { useAuth } from '@/app/contexts/AuthContext';

// --- Componentes de Shadcn UI y Lucide Icons ---
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Input } from '@/components/ui/input';
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MoreHorizontal, Trash, Edit, Mail, Search, CheckSquare, Eye, Building2 } from 'lucide-react';

moment.locale('es');

// --- FUNCIÓN AUXILIAR PARA OBTENER LOS ESTILOS Y TEXTO DEL BADGE ---
const getStatusBadge = (status) => {
    switch (status) {
        case 'received':
            return { text: 'Recibido', variant: 'default', className: 'bg-blue-500 hover:bg-blue-600', icon: <Mail className="mr-1 h-3 w-3" /> };
        case 'in_review':
            return { text: 'En Revisión', variant: 'secondary', icon: <Eye className="mr-1 h-3 w-3" /> };
        case 'resolved':
            return { text: 'Resuelto', variant: 'default', className: 'bg-green-600 hover:bg-green-700 text-white border-transparent', icon: <CheckSquare className="mr-1 h-3 w-3" /> };
        default:
            return { text: status, variant: 'outline', icon: null };
    }
};

export default function BuzonPage() {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    // 2. USAR EL HOOK DE TENANT
    const [suggestionsSnapshot, loading] = useTenantQuery('suggestions', null);

    // 3. CARGAR FRACCIONAMIENTOS (Solo si es Super Admin)
    const [fraccionamientosSnapshot] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    const fraccionamientos = useMemo(() => {
        return fraccionamientosSnapshot?.docs.map(doc => ({ id: doc.id, ...doc.data() })) || [];
    }, [fraccionamientosSnapshot]);

    // Estados para filtros y paginación
    const [filter, setFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [fraccionamientoFilter, setFraccionamientoFilter] = useState('all'); // Filtro por fraccionamiento
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 8;

    // Estados para modales
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);

    // Helper para nombre de fraccionamiento
    const getFraccionamientoName = (id) => {
        const found = fraccionamientos.find(f => f.id === id);
        return found ? found.name : 'Desconocido';
    };

    const filteredAndPaginatedSuggestions = useMemo(() => {
        if (!suggestionsSnapshot) return { data: [], totalPages: 0 };

        const allSuggestions = suggestionsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        const filtered = allSuggestions.filter(sug => {
            const searchMatch = sug.userName?.toLowerCase().includes(filter.toLowerCase()) ||
                sug.message?.toLowerCase().includes(filter.toLowerCase());

            const statusMatch = statusFilter === 'all' || sug.status === statusFilter;

            // Filtro de Fraccionamiento (Solo Super Admin)
            const fracMatch = isSuperAdmin
                ? (fraccionamientoFilter === 'all' || sug.fraccionamientoId === fraccionamientoFilter)
                : true;

            return searchMatch && statusMatch && fracMatch;
        });

        const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
        const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
        const data = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);

        return { data, totalPages };
    }, [suggestionsSnapshot, filter, statusFilter, fraccionamientoFilter, currentPage, isSuperAdmin]);

    const handleStatusChange = async (id, newStatus) => {
        const itemRef = doc(db, "suggestions", id);
        await updateDoc(itemRef, { status: newStatus });
    };

    const confirmDelete = (item) => {
        setItemToDelete(item);
        setIsDeleteDialogOpen(true);
    };

    const handleDelete = async () => {
        if (!itemToDelete) return;
        await deleteDoc(doc(db, "suggestions", itemToDelete.id));
        setIsDeleteDialogOpen(false);
        setItemToDelete(null);
    };

    return (
        <div className="w-full space-y-4">
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle>Buzón de Colonos</CardTitle>
                            <CardDescription>Gestiona las quejas, sugerencias y propuestas recibidas.</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col md:flex-row items-center gap-4 mb-4">
                        <div className="relative flex-1 w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                            <Input
                                placeholder="Buscar por colono o mensaje..."
                                value={filter}
                                onChange={(e) => setFilter(e.target.value)}
                                className="pl-10 w-full"
                            />
                        </div>

                        {/* SELECTOR DE FRACCIONAMIENTOS (Solo Super Admin) */}
                        {isSuperAdmin && (
                            <Select value={fraccionamientoFilter} onValueChange={setFraccionamientoFilter}>
                                <SelectTrigger className="w-[250px]">
                                    <SelectValue placeholder="Filtrar por Fraccionamiento" />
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

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="outline">Estado: <span className="capitalize ml-2">{statusFilter === 'all' ? 'Todos' : getStatusBadge(statusFilter).text}</span></Button></DropdownMenuTrigger>
                            <DropdownMenuContent>
                                <DropdownMenuCheckboxItem checked={statusFilter === 'all'} onCheckedChange={() => setStatusFilter('all')}>Todos</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={statusFilter === 'received'} onCheckedChange={() => setStatusFilter('received')}>Recibidos</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={statusFilter === 'in_review'} onCheckedChange={() => setStatusFilter('in_review')}>En Revisión</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={statusFilter === 'resolved'} onCheckedChange={() => setStatusFilter('resolved')}>Resueltos</DropdownMenuCheckboxItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    {isSuperAdmin && <TableHead>Fraccionamiento</TableHead>}
                                    <TableHead>Colono / Propiedad</TableHead>
                                    <TableHead>Mensaje</TableHead>
                                    <TableHead>Fecha</TableHead>
                                    <TableHead>Estado</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? Array.from({ length: ITEMS_PER_PAGE }).map((_, i) => (
                                    <TableRow key={i}><TableCell colSpan={isSuperAdmin ? 6 : 5}><Skeleton className="h-12 w-full" /></TableCell></TableRow>
                                )) : filteredAndPaginatedSuggestions.data.length > 0 ? (
                                    filteredAndPaginatedSuggestions.data.map((sug) => {
                                        const badgeProps = getStatusBadge(sug.status);
                                        return (
                                            <TableRow key={sug.id}>
                                                {/* COLUMNA DE FRACCIONAMIENTO */}
                                                {isSuperAdmin && (
                                                    <TableCell>
                                                        <div className="flex items-center gap-2 text-sm text-gray-600">
                                                            <Building2 className="h-3 w-3 text-gray-400" />
                                                            {sug.fraccionamientoId ? getFraccionamientoName(sug.fraccionamientoId) : <span className="text-xs italic text-gray-400">N/A</span>}
                                                        </div>
                                                    </TableCell>
                                                )}

                                                <TableCell className="font-medium">
                                                    <div>{sug.userName}</div>
                                                    <div className="text-xs text-gray-500">{sug.propertyAddress}</div>
                                                </TableCell>
                                                <TableCell className="text-gray-600 max-w-sm truncate">{sug.message}</TableCell>
                                                <TableCell className="text-gray-500 text-xs">{moment(sug.createdAt?.toDate()).format('lll')}</TableCell>
                                                <TableCell>
                                                    <Badge variant={badgeProps.variant} className={badgeProps.className}>
                                                        {badgeProps.icon}
                                                        {badgeProps.text}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuLabel>Cambiar Estado</DropdownMenuLabel>
                                                            <DropdownMenuItem onClick={() => handleStatusChange(sug.id, 'in_review')}>Marcar como En Revisión</DropdownMenuItem>
                                                            <DropdownMenuItem onClick={() => handleStatusChange(sug.id, 'resolved')}>Marcar como Resuelto</DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem className="text-red-600" onClick={() => confirmDelete(sug)}><Trash className="mr-2 h-4 w-4" /> Eliminar</DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                ) : (
                                    <TableRow><TableCell colSpan={isSuperAdmin ? 6 : 5} className="h-24 text-center">No se encontraron mensajes con los filtros aplicados.</TableCell></TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                    <div className="flex items-center justify-end space-x-2 py-4">
                        <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Anterior</Button>
                        <span className="text-sm">Página {currentPage} de {filteredAndPaginatedSuggestions.totalPages || 1}</span>
                        <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(filteredAndPaginatedSuggestions.totalPages, p + 1))} disabled={currentPage === filteredAndPaginatedSuggestions.totalPages || filteredAndPaginatedSuggestions.totalPages === 0}>Siguiente</Button>
                    </div>
                </CardContent>
            </Card>

            <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                        <AlertDialogDescription>Esta acción eliminará permanentemente el mensaje. No se puede deshacer.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">Sí, eliminar</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}