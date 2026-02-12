"use client";
import { collection, deleteDoc, doc, query, orderBy, getDocs } from 'firebase/firestore'; // Agregamos collection y query explícitos para cargar fraccionamientos
import moment from 'moment';
import 'moment/locale/es';
import React, { useMemo, useState } from 'react';
import { db } from '@/app/utils/firebaseClient';
import { useCollection } from 'react-firebase-hooks/firestore';

// 1. IMPORTAR EL HOOK DE TENANT Y AUTH
import { useTenantQuery } from '@/app/hooks/useTenantQuery';
import { useAuth } from '@/app/contexts/AuthContext';

// --- Componentes de Shadcn UI y Lucide Icons ---
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MoreHorizontal, PlusCircle, Trash, Edit, Pin, Link as LinkIcon, CalendarClock, CalendarX, CheckCircle, Building2 } from 'lucide-react';

// --- Componente Personalizado ---
import NoticeForm from '@/app/components/NoticeForm';

moment.locale('es');

// --- FUNCIÓN AUXILIAR PARA OBTENER EL ESTADO DEL AVISO ---
const getNoticeStatus = (notice) => {
    const now = moment();
    const publishDate = notice.publishDate && typeof notice.publishDate.toDate === 'function' ? moment(notice.publishDate.toDate()) : moment();
    const expiryDate = notice.expiryDate && typeof notice.expiryDate.toDate === 'function' ? moment(notice.expiryDate.toDate()) : null;

    if (expiryDate && now.isAfter(expiryDate)) {
        return { text: 'Expirado', variant: 'outline', icon: <CalendarX className="mr-1 h-3 w-3" /> };
    }
    if (now.isBefore(publishDate)) {
        return { text: 'Programado', variant: 'secondary', icon: <CalendarClock className="mr-1 h-3 w-3" /> };
    }
    return { text: 'Publicado', variant: 'default', className: 'bg-green-600 hover:bg-green-700', icon: <CheckCircle className="mr-1 h-3 w-3" /> };
};

export default function AvisosPage() {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    // 2. USAR EL HOOK DE TENANT
    const [noticesSnapshot, loading] = useTenantQuery('notices', null);

    // 3. CARGAR FRACCIONAMIENTOS (Solo si es Super Admin para el filtro)
    // Esto es necesario para mapear IDs a Nombres y llenar el Select
    const [fraccionamientosSnapshot] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    const fraccionamientos = useMemo(() => {
        return fraccionamientosSnapshot?.docs.map(doc => ({ id: doc.id, ...doc.data() })) || [];
    }, [fraccionamientosSnapshot]);

    const [filter, setFilter] = useState('');
    const [fraccionamientoFilter, setFraccionamientoFilter] = useState('all'); // Nuevo estado para el filtro de select
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [selectedNotice, setSelectedNotice] = useState(null);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);

    // Helper para obtener nombre del fraccionamiento
    const getFraccionamientoName = (id) => {
        const found = fraccionamientos.find(f => f.id === id);
        return found ? found.name : 'Desconocido';
    };

    // 4. LÓGICA DE ORDENAMIENTO Y FILTRADO EN EL CLIENTE
    const filteredNotices = useMemo(() => {
        if (!noticesSnapshot) return [];

        const allNotices = noticesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        // Filtrar por búsqueda de texto Y por fraccionamiento seleccionado
        const filtered = allNotices.filter(doc => {
            const matchesText = doc.title?.toLowerCase().includes(filter.toLowerCase());

            // Si es Super Admin y seleccionó un fraccionamiento específico, filtrar.
            // Si seleccionó 'all' o no es Super Admin, pasa siempre (true).
            const matchesFraccionamiento = isSuperAdmin
                ? (fraccionamientoFilter === 'all' || doc.fraccionamientoId === fraccionamientoFilter)
                : true;

            return matchesText && matchesFraccionamiento;
        });

        // Ordenamiento: Pinned primero
        filtered.sort((a, b) => {
            if (a.isPinned !== b.isPinned) {
                return a.isPinned ? -1 : 1;
            }
            return 0;
        });

        return filtered;
    }, [noticesSnapshot, filter, fraccionamientoFilter, isSuperAdmin]);

    const handleEdit = (notice) => { setSelectedNotice(notice); setIsFormModalOpen(true); };
    const handleAddNew = () => { setSelectedNotice(null); setIsFormModalOpen(true); };
    const confirmDelete = (item) => { setItemToDelete(item); setIsAlertOpen(true); };

    const handleDelete = async () => {
        if (!itemToDelete) return;
        try {
            await deleteDoc(doc(db, "notices", itemToDelete.id));
        } catch (error) {
            console.error("Error al eliminar aviso:", error);
        } finally {
            setIsAlertOpen(false);
            setItemToDelete(null);
        }
    };

    return (
        <div className="w-full space-y-4">
            {isFormModalOpen && <NoticeForm notice={selectedNotice} onClose={() => setIsFormModalOpen(false)} />}

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle>Gestión de Avisos</CardTitle>
                            <CardDescription>Crea, programa y administra los comunicados para los residentes.</CardDescription>
                        </div>
                        <Button onClick={handleAddNew}><PlusCircle className="mr-2 h-4 w-4" /> Nuevo Aviso</Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col md:flex-row items-center gap-4 mb-4">
                        <Input
                            placeholder="Buscar por título..."
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="flex-1"
                        />

                        {/* SELECT DE FRACCIONAMIENTOS (Solo visible para Super Admin) */}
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
                    </div>

                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[120px]">Estado</TableHead>
                                    {isSuperAdmin && <TableHead>Fraccionamiento</TableHead>}
                                    <TableHead>Título</TableHead>
                                    <TableHead>Publicación</TableHead>
                                    <TableHead>Expiración</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? Array.from({ length: 5 }).map((_, i) => (
                                    <TableRow key={i}><TableCell colSpan={isSuperAdmin ? 6 : 5}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                                )) : filteredNotices.length > 0 ? filteredNotices.map(notice => {
                                    const status = getNoticeStatus(notice);

                                    const publishDateFormatted = notice.publishDate && typeof notice.publishDate.toDate === 'function' ? moment(notice.publishDate.toDate()).format('ll') : 'N/A';
                                    const expiryDateFormatted = notice.expiryDate && typeof notice.expiryDate.toDate === 'function' ? moment(notice.expiryDate.toDate()).format('ll') : 'Nunca';

                                    return (
                                        <TableRow key={notice.id}>
                                            <TableCell><Badge variant={status.variant} className={status.className}>{status.icon}{status.text}</Badge></TableCell>

                                            {/* Columna de Fraccionamiento */}
                                            {isSuperAdmin && (
                                                <TableCell>
                                                    <div className="flex items-center gap-2 text-sm text-gray-600">
                                                        <Building2 className="h-3 w-3 text-gray-400" />
                                                        {/* Usamos el helper o mostramos 'Global/No Asignado' si no tiene ID */}
                                                        {notice.fraccionamientoId ? getFraccionamientoName(notice.fraccionamientoId) : <span className="italic text-gray-400">No asignado</span>}
                                                    </div>
                                                </TableCell>
                                            )}

                                            <TableCell className="font-medium">
                                                <div className="flex items-center gap-2">
                                                    {notice.isPinned && <Pin className="h-4 w-4 text-blue-600" title="Fijado" />}
                                                    {notice.title}
                                                    {notice.fileUrl && <LinkIcon className="h-4 w-4 text-gray-400" title="Contiene archivo adjunto" />}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-sm text-gray-500">{publishDateFormatted}</TableCell>
                                            <TableCell className="text-sm text-gray-500">{expiryDateFormatted}</TableCell>
                                            <TableCell className="text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem onClick={() => handleEdit(notice)}><Edit className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>
                                                        <DropdownMenuItem className="text-red-600" onClick={() => confirmDelete(notice)}><Trash className="mr-2 h-4 w-4" /> Eliminar</DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    );
                                }) : <TableRow><TableCell colSpan={isSuperAdmin ? 6 : 5} className="h-24 text-center">No se encontraron avisos.</TableCell></TableRow>}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                        <AlertDialogDescription>Esta acción eliminará permanentemente el aviso.</AlertDialogDescription>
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