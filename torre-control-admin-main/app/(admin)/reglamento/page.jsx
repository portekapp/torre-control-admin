"use client";
import { deleteDoc, doc } from 'firebase/firestore';
import React, { useMemo, useState } from 'react';
import { db } from '@/app/utils/firebaseClient';

// --- 1. IMPORTAR EL HOOK DE TENANT ---
import { useTenantQuery } from '@/app/hooks/useTenantQuery';

// --- Componentes de Shadcn UI y Lucide Icons ---
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from '@/components/ui/input';
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal, PlusCircle, Trash, Edit, FileUp } from 'lucide-react';

// --- Componentes Personalizados ---
import RegulationForm from '@/app/components/RegulationForm';
import RegulationBulkUploadModal from '@/app/components/RegulationBulkUploadModal';

const getSeverityBadge = (severity) => {
    switch (severity) {
        case 'Grave': return <Badge variant="destructive">Grave</Badge>;
        case 'Moderada': return <Badge variant="default" className="bg-yellow-500 hover:bg-yellow-500">Moderada</Badge>;
        case 'Leve': return <Badge variant="secondary">Leve</Badge>;
        default: return <Badge variant="outline">{severity}</Badge>;
    }
};

export default function ReglamentoPage() {
    // 2. USAR EL HOOK DE TENANT PARA FILTRAR AUTOMÁTICAMENTE
    // Reemplaza el fetching manual. Ordenamos por 'code' ascendente.
    const [regulationsSnapshot, loading, error] = useTenantQuery('regulations', null);

    const [filter, setFilter] = useState('');
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [selectedRegulation, setSelectedRegulation] = useState(null);
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);

    // 3. PROCESAR EL SNAPSHOT DEL HOOK
    const regulations = useMemo(() => {
        if (!regulationsSnapshot) return [];
        return regulationsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }, [regulationsSnapshot]);

    const filteredRegulations = useMemo(() =>
        regulations.filter(doc =>
            doc.title?.toLowerCase().includes(filter.toLowerCase()) ||
            doc.code?.toLowerCase().includes(filter.toLowerCase())
        ),
        [regulations, filter]);

    const handleEdit = (item) => { setSelectedRegulation(item); setIsFormModalOpen(true); };
    const handleAddNew = () => { setSelectedRegulation(null); setIsFormModalOpen(true); };
    const confirmDelete = (item) => { setItemToDelete(item); setIsAlertOpen(true); };

    const handleDelete = async () => {
        if (!itemToDelete) return;
        try {
            await deleteDoc(doc(db, "regulations", itemToDelete.id));
            // No es necesario llamar a fetchRegulations() porque useTenantQuery escucha cambios en tiempo real
        } catch (error) {
            console.error("Error al eliminar:", error);
        } finally {
            setIsAlertOpen(false);
            setItemToDelete(null);
        }
    };

    return (
        <div className="w-full space-y-4">
            {/* Los modales ya no necesitan refrescar la lista manualmente */}
            {isFormModalOpen && (
                <RegulationForm
                    regulation={selectedRegulation}
                    onClose={() => setIsFormModalOpen(false)}
                    onSave={() => setIsFormModalOpen(false)}
                />
            )}

            {isBulkModalOpen && (
                <RegulationBulkUploadModal
                    onClose={() => setIsBulkModalOpen(false)}
                    onComplete={() => { /* La lista se actualiza sola */ }}
                />
            )}

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle>Catálogo de Reglamento</CardTitle>
                            <CardDescription>Administra las faltas que pueden ser aplicadas en las sanciones.</CardDescription>
                        </div>
                        <div className="flex gap-2">
                            <Button variant="outline" onClick={() => setIsBulkModalOpen(true)}><FileUp className="mr-2 h-4 w-4" /> Importar</Button>
                            <Button onClick={handleAddNew}><PlusCircle className="mr-2 h-4 w-4" /> Nueva Falta</Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center gap-4 mb-4">
                        <Input placeholder="Buscar por código o título..." value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-sm" />
                    </div>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[100px]">Código</TableHead>
                                    <TableHead>Título</TableHead>
                                    <TableHead>Categoría</TableHead>
                                    <TableHead>Gravedad</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? Array.from({ length: 5 }).map((_, i) => (
                                    <TableRow key={i}><TableCell colSpan={5}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                                )) : filteredRegulations.length > 0 ? filteredRegulations.map(item => {
                                    return (
                                        <TableRow key={item.id}>
                                            <TableCell className="font-mono text-sm">{item.code}</TableCell>
                                            <TableCell className="font-medium">{item.title}</TableCell>
                                            <TableCell className="text-gray-500">{item.category}</TableCell>
                                            <TableCell>{getSeverityBadge(item.severity)}</TableCell>
                                            <TableCell className="text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem onClick={() => handleEdit(item)}><Edit className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>
                                                        <DropdownMenuItem className="text-red-600" onClick={() => confirmDelete(item)}><Trash className="mr-2 h-4 w-4" /> Eliminar</DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    );
                                }) : <TableRow><TableCell colSpan={5} className="h-24 text-center">No se encontraron faltas.</TableCell></TableRow>}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                        <AlertDialogDescription>Esta acción eliminará permanentemente el registro del reglamento.</AlertDialogDescription>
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