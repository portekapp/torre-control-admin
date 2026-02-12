"use client";
import React, { useState, useMemo } from 'react';
import { collection, query, orderBy, deleteDoc, doc } from 'firebase/firestore';
import { useCollection } from 'react-firebase-hooks/firestore';
import { db } from '@/app/utils/firebaseClient';
import moment from 'moment';
import 'moment/locale/es';

// UI
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Search, MoreHorizontal, Edit, Trash2, MapPin, Layers, Building } from 'lucide-react';

import FraccionamientoForm from '@/app/components/FraccionamientoForm';

export default function FraccionamientosPage() {
    const [snapshot, loading, error] = useCollection(query(collection(db, 'fraccionamientos'), orderBy('createdAt', 'desc')));

    const [filter, setFilter] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);

    const fraccionamientos = useMemo(() => {
        if (!snapshot) return [];
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }, [snapshot]);

    const filteredItems = fraccionamientos.filter(item =>
        item.name.toLowerCase().includes(filter.toLowerCase()) ||
        item.address.toLowerCase().includes(filter.toLowerCase())
    );

    // Mapeo para mostrar nombre del padre en lugar del ID
    const getParentName = (parentId) => {
        if (!parentId) return null;
        const parent = fraccionamientos.find(f => f.id === parentId);
        return parent ? parent.name : 'Desconocido';
    };

    const handleEdit = (item) => {
        setSelectedItem(item);
        setIsFormOpen(true);
    };

    const handleDelete = async () => {
        if (itemToDelete) {
            try {
                await deleteDoc(doc(db, 'fraccionamientos', itemToDelete.id));
                // Nota: Aquí idealmente también deberías desactivar al usuario admin asociado
            } catch (err) {
                console.error(err);
                alert("Error al eliminar");
            }
            setIsDeleteOpen(false);
            setItemToDelete(null);
        }
    };

    return (
        <div className="w-full space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-[#05261A]">Fraccionamientos</h1>
                    <p className="text-gray-500">Gestión de conjuntos residenciales y sus administradores.</p>
                </div>
                <Button onClick={() => { setSelectedItem(null); setIsFormOpen(true); }} className="bg-[#05261A] text-[#E0F252] hover:bg-[#0a3d2b]">
                    <Plus className="mr-2 h-4 w-4" /> Nuevo Fraccionamiento
                </Button>
            </div>

            {isFormOpen && (
                <FraccionamientoForm
                    frac={selectedItem}
                    onClose={() => setIsFormOpen(false)}
                    onSave={() => { }}
                />
            )}

            <Card>
                <CardHeader>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                        <Input
                            placeholder="Buscar por nombre o dirección..."
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="pl-10 max-w-sm"
                        />
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[80px]">Imagen</TableHead>
                                    <TableHead>Nombre</TableHead>
                                    <TableHead>Dirección</TableHead>
                                    <TableHead>Jerarquía</TableHead>
                                    <TableHead>Registro</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    <TableRow><TableCell colSpan={6} className="h-24 text-center">Cargando...</TableCell></TableRow>
                                ) : filteredItems.length > 0 ? (
                                    filteredItems.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell>
                                                <Avatar className="h-10 w-10 rounded-lg">
                                                    <AvatarImage src={item.photoUrl} className="object-cover" />
                                                    <AvatarFallback className="rounded-lg bg-gray-100"><Building className="h-5 w-5 text-gray-400" /></AvatarFallback>
                                                </Avatar>
                                            </TableCell>
                                            <TableCell className="font-medium text-[#05261A]">{item.name}</TableCell>
                                            <TableCell className="text-gray-500 max-w-xs truncate">{item.address}</TableCell>
                                            <TableCell>
                                                {item.parentFraccionamientoId ? (
                                                    <Badge variant="secondary" className="flex w-fit items-center gap-1">
                                                        <Layers className="h-3 w-3" />
                                                        Sub de: {getParentName(item.parentFraccionamientoId)}
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="outline" className="text-gray-500">Principal</Badge>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-xs text-gray-400">
                                                {item.createdAt?.seconds ? moment(item.createdAt.toDate()).format('LL') : '-'}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuLabel>Opciones</DropdownMenuLabel>
                                                        <DropdownMenuItem onClick={() => handleEdit(item)}>
                                                            <Edit className="mr-2 h-4 w-4" /> Editar Info
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem className="text-red-600 focus:text-red-600" onClick={() => { setItemToDelete(item); setIsDeleteOpen(true); }}>
                                                            <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow><TableCell colSpan={6} className="h-24 text-center">No se encontraron resultados.</TableCell></TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Eliminar Fraccionamiento?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción eliminará el registro del fraccionamiento <span className="font-bold text-black">{itemToDelete?.name}</span>.
                            <br /><br />
                            Nota: El usuario administrador y los colonos asociados NO se eliminarán automáticamente, pero quedarán huérfanos.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">Eliminar</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}