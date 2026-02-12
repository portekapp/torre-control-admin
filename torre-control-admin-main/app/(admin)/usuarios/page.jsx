"use client";
import { collection, deleteDoc, doc, query, orderBy } from 'firebase/firestore';
import React, { useMemo, useState } from 'react';
import { db } from '@/app/utils/firebaseClient';
import { useCollection } from 'react-firebase-hooks/firestore';

// 1. IMPORTAR EL HOOK DE TENANT Y AUTH
import { useTenantQuery } from '@/app/hooks/useTenantQuery';
import { useAuth } from '@/app/contexts/AuthContext';

// --- Componentes de Shadcn UI y Lucide Icons ---
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { MoreHorizontal, PlusCircle, Trash, Edit, QrCode, FileUp, Building2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

// --- Modales Personalizados ---
import UserForm from '@/app/components/UserForm';
import WorkerQrModal from '@/app/components/WorkerQrModal';
import UserBulkUploadModal from '@/app/components/UserBulkUploadModal';

export default function GestionUsuarios() {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    // 2. USAR EL HOOK DE TENANT
    // Filtramos automáticamente usuarios por fraccionamiento si es admin local
    const [usersSnapshot, loading, error] = useTenantQuery('users', null);

    // 3. CARGAR FRACCIONAMIENTOS (Solo si es Super Admin para el filtro)
    const [fraccionamientosSnapshot] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    const fraccionamientos = useMemo(() => {
        return fraccionamientosSnapshot?.docs.map(doc => ({ id: doc.id, ...doc.data() })) || [];
    }, [fraccionamientosSnapshot]);

    const [filter, setFilter] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [fraccionamientoFilter, setFraccionamientoFilter] = useState('all'); // Filtro por fraccionamiento

    // Estados para los modales
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    const [isQrModalOpen, setIsQrModalOpen] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState(null);

    // Helper para nombre de fraccionamiento
    const getFraccionamientoName = (id) => {
        const found = fraccionamientos.find(f => f.id === id);
        return found ? found.name : 'Desconocido/Global';
    };

    // Lógica de filtrado
    const filteredUsers = useMemo(() => {
        if (!usersSnapshot) return [];

        const usersData = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        return usersData.filter(userData => {
            const nameMatch = userData.name?.toLowerCase().includes(filter.toLowerCase()) ||
                userData.email?.toLowerCase().includes(filter.toLowerCase());

            const roleMatch = roleFilter === 'all' || userData.role === roleFilter;

            // Filtro de Fraccionamiento (Solo Super Admin)
            const fracMatch = isSuperAdmin
                ? (fraccionamientoFilter === 'all' || userData.fraccionamientoId === fraccionamientoFilter)
                : true;

            return nameMatch && roleMatch && fracMatch;
        });
    }, [usersSnapshot, filter, roleFilter, fraccionamientoFilter, isSuperAdmin]);

    // --- Handlers de Acciones ---
    const handleEdit = (userData) => {
        setSelectedUser(userData);
        setIsFormModalOpen(true);
    };

    const handleAddNew = () => {
        setSelectedUser(null);
        setIsFormModalOpen(true);
    };

    const handleShowQr = (userData) => {
        setSelectedUser(userData);
        setIsQrModalOpen(true);
    };

    const confirmDelete = (userData) => {
        setUserToDelete(userData);
        setIsDeleteDialogOpen(true);
    };

    const handleDelete = async () => {
        if (!userToDelete) return;
        try {
            await deleteDoc(doc(db, "users", userToDelete.id));
        } catch (error) {
            console.error("Error deleting document: ", error);
        } finally {
            setIsDeleteDialogOpen(false);
            setUserToDelete(null);
        }
    };

    return (
        <div className="w-full space-y-4">
            {isFormModalOpen && (
                <UserForm
                    user={selectedUser}
                    onClose={() => setIsFormModalOpen(false)}
                    onSave={() => setIsFormModalOpen(false)} // useTenantQuery actualiza solo
                />
            )}

            {isBulkModalOpen && (
                <UserBulkUploadModal
                    onClose={() => setIsBulkModalOpen(false)}
                    onComplete={() => { }} // useTenantQuery actualiza solo
                />
            )}
            {isQrModalOpen && selectedUser && (
                <WorkerQrModal user={selectedUser} onClose={() => setIsQrModalOpen(false)} />
            )}

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle>Gestión de Usuarios</CardTitle>
                            <CardDescription>Administra, filtra y busca todos los usuarios del sistema.</CardDescription>
                        </div>
                        <div className='flex gap-3'>
                            <Button variant="outline" onClick={() => setIsBulkModalOpen(true)}>
                                <FileUp className="mr-2 h-4 w-4" /> Importar Usuarios
                            </Button>
                            <Button onClick={handleAddNew}>
                                <PlusCircle className="mr-2 h-4 w-4" /> Nuevo Usuario
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col md:flex-row items-center gap-4 mb-4">
                        <div className="relative flex-1 w-full">
                            <Input
                                placeholder="Filtrar por nombre o email..."
                                value={filter}
                                onChange={(e) => setFilter(e.target.value)}
                                className="w-full"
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
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline">Filtrar por Rol</Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                                <DropdownMenuCheckboxItem checked={roleFilter === 'all'} onCheckedChange={() => setRoleFilter('all')}>Todos</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={roleFilter === 'colono'} onCheckedChange={() => setRoleFilter('colono')}>Colonos</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={roleFilter === 'guardia'} onCheckedChange={() => setRoleFilter('guardia')}>Guardias</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={roleFilter === 'trabajador'} onCheckedChange={() => setRoleFilter('trabajador')}>Trabajadores</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={roleFilter === 'admin'} onCheckedChange={() => setRoleFilter('admin')}>Admins</DropdownMenuCheckboxItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>

                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    {isSuperAdmin && <TableHead>Fraccionamiento</TableHead>}
                                    <TableHead>Nombre</TableHead>
                                    <TableHead>Email / Puesto</TableHead>
                                    <TableHead>Propiedades / Info</TableHead>
                                    <TableHead>Rol</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    Array.from({ length: 5 }).map((_, i) => (
                                        <TableRow key={i}><TableCell colSpan={isSuperAdmin ? 6 : 5}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                                    ))
                                ) : filteredUsers.length > 0 ? (
                                    filteredUsers.map((userData) => (
                                        <TableRow key={userData.id}>
                                            {/* COLUMNA DE FRACCIONAMIENTO */}
                                            {isSuperAdmin && (
                                                <TableCell>
                                                    <div className="flex items-center gap-2 text-sm text-gray-600">
                                                        <Building2 className="h-3 w-3 text-gray-400" />
                                                        {userData.fraccionamientoId ? getFraccionamientoName(userData.fraccionamientoId) : <span className="text-xs italic text-gray-400">N/A</span>}
                                                    </div>
                                                </TableCell>
                                            )}

                                            <TableCell className="font-medium">{userData.name}</TableCell>

                                            <TableCell className="text-gray-500">
                                                {userData.role === 'trabajador' ? (
                                                    <span className="font-medium text-gray-700">{userData.jobTitle}</span>
                                                ) : (
                                                    userData.email
                                                )}
                                            </TableCell>

                                            <TableCell>
                                                {userData.role === 'colono' && userData.houseNumbers && userData.houseNumbers.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1">
                                                        {userData.houseNumbers.map((address, index) => (
                                                            <Badge key={index} variant="secondary">{address}</Badge>
                                                        ))}
                                                    </div>
                                                ) : userData.role === 'trabajador' ? (
                                                    <span className="text-xs text-gray-400">{userData.workSchedule}</span>
                                                ) : (
                                                    <span className="text-gray-400">-</span>
                                                )}
                                            </TableCell>

                                            <TableCell>
                                                <Badge variant={userData.role === 'admin' ? 'destructive' : 'secondary'} className="capitalize">
                                                    {userData.role === 'fraccionamiento_admin' ? 'Admin Local' : userData.role}
                                                </Badge>
                                            </TableCell>

                                            <TableCell className="text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" className="h-8 w-8 p-0">
                                                            <span className="sr-only">Abrir menú</span>
                                                            <MoreHorizontal className="h-4 w-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                                                        <DropdownMenuItem onClick={() => handleEdit(userData)}>
                                                            <Edit className="mr-2 h-4 w-4" /> Editar
                                                        </DropdownMenuItem>
                                                        {userData.role === 'trabajador' && (
                                                            <DropdownMenuItem onClick={() => handleShowQr(userData)}>
                                                                <QrCode className="mr-2 h-4 w-4" /> Mostrar QR
                                                            </DropdownMenuItem>
                                                        )}
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem className="text-red-600" onClick={() => confirmDelete(userData)}>
                                                            <Trash className="mr-2 h-4 w-4" /> Eliminar
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={isSuperAdmin ? 6 : 5} className="h-24 text-center">
                                            No se encontraron usuarios.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción no se puede deshacer. Se eliminará permanentemente al usuario
                            <span className="font-bold"> {userToDelete?.name}</span> y todos sus datos asociados.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
                            Sí, eliminar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}