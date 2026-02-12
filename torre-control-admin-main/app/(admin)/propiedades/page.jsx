"use client";
import { collection, deleteDoc, doc, runTransaction, query, orderBy } from 'firebase/firestore';
import React, { useMemo, useState } from 'react';
import { db } from '@/app/utils/firebaseClient';
import { useCollection } from 'react-firebase-hooks/firestore';

// 1. IMPORTAR HOOKS
import { useTenantQuery } from '@/app/hooks/useTenantQuery';
import { useAuth } from '@/app/contexts/AuthContext';

// --- Componentes de Shadcn UI y Lucide Icons ---
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MoreHorizontal, PlusCircle, Trash, Edit, ArrowUpDown, Car, FileUp, Building2 } from 'lucide-react';

// --- Modales Personalizados ---
import PropertyForm from '@/app/components/PropertyForm';
import BulkUploadModal from '@/app/components/BulkUploadModal';

export default function PropiedadesPage() {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    // 2. USAR EL HOOK FILTRADO (SIN ORDENAMIENTO DE SERVIDOR)
    // Pasamos 'null' como campo de ordenamiento para evitar errores de índice compuesto en Firestore.
    // El ordenamiento se manejará en el cliente (filteredAndSortedProperties).
    const [propertiesSnapshot, loading, error] = useTenantQuery('properties', null);

    // 3. CARGAR FRACCIONAMIENTOS (Solo si es Super Admin)
    const [fraccionamientosSnapshot] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    const fraccionamientos = useMemo(() => {
        return fraccionamientosSnapshot?.docs.map(doc => ({ id: doc.id, ...doc.data() })) || [];
    }, [fraccionamientosSnapshot]);

    // Estados de filtros
    const [filter, setFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [typeFilter, setTypeFilter] = useState('all');
    const [fraccionamientoFilter, setFraccionamientoFilter] = useState('all');
    const [sorting, setSorting] = useState({ column: 'address', direction: 'asc' });

    // Estados de modales
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [selectedProperty, setSelectedProperty] = useState(null);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [propertyToDelete, setPropertyToDelete] = useState(null);
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);

    // Helper para nombre de fraccionamiento
    const getFraccionamientoName = (id) => {
        const found = fraccionamientos.find(f => f.id === id);
        return found ? found.name : 'Desconocido';
    };

    const filteredAndSortedProperties = useMemo(() => {
        // Validación robusta antes de mapear
        if (loading || !propertiesSnapshot || !propertiesSnapshot.docs) return [];

        let props = propertiesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        props = props.filter(prop => {
            const ownerNames = prop.owners?.map(o => o.name).join(' ').toLowerCase() || '';
            const searchMatch = prop.address.toLowerCase().includes(filter.toLowerCase()) || ownerNames.includes(filter.toLowerCase());

            const statusMatch = statusFilter === 'all' ||
                (statusFilter === 'assigned' && prop.owners && prop.owners.length > 0) ||
                (statusFilter === 'available' && (!prop.owners || prop.owners.length === 0));

            const typeMatch = typeFilter === 'all' || prop.type === typeFilter;

            // Filtro de Fraccionamiento (Solo Super Admin)
            const fracMatch = isSuperAdmin
                ? (fraccionamientoFilter === 'all' || prop.fraccionamientoId === fraccionamientoFilter)
                : true;

            return searchMatch && statusMatch && typeMatch && fracMatch;
        });

        props.sort((a, b) => {
            const valA = a[sorting.column] || '';
            const valB = b[sorting.column] || '';
            if (valA < valB) return sorting.direction === 'asc' ? -1 : 1;
            if (valA > valB) return sorting.direction === 'asc' ? 1 : -1;
            return 0;
        });

        return props;
    }, [propertiesSnapshot, filter, statusFilter, typeFilter, fraccionamientoFilter, sorting, isSuperAdmin, loading]);

    const handleSort = (column) => {
        const isAsc = sorting.column === column && sorting.direction === 'asc';
        setSorting({ column, direction: isAsc ? 'desc' : 'asc' });
    };

    const handleEdit = (prop) => {
        setSelectedProperty(prop);
        setIsFormModalOpen(true);
    };

    const handleAddNew = () => {
        setSelectedProperty(null);
        setIsFormModalOpen(true);
    };

    const confirmDelete = (prop) => {
        setPropertyToDelete(prop);
        setIsDeleteDialogOpen(true);
    };

    const handleDelete = async () => {
        if (!propertyToDelete) return;
        try {
            await runTransaction(db, async (transaction) => {
                const propRef = doc(db, "properties", propertyToDelete.id);
                const propDoc = await transaction.get(propRef);
                if (!propDoc.exists()) throw new Error("La propiedad ya no existe.");

                const owners = propDoc.data().owners || [];

                for (const owner of owners) {
                    const userRef = doc(db, "users", owner.id);
                    const userDoc = await transaction.get(userRef);
                    if (userDoc.exists()) {
                        const currentPropertyIds = userDoc.data().propertyIds || [];
                        const newPropertyIds = currentPropertyIds.filter(id => id !== propertyToDelete.id);
                        transaction.update(userRef, { propertyIds: newPropertyIds });
                    }
                }
                transaction.delete(propRef);
            });
        } catch (err) {
            console.error("Error al eliminar propiedad:", err);
            alert("Error: " + err.message);
        } finally {
            setIsDeleteDialogOpen(false);
            setPropertyToDelete(null);
        }
    };

    if (error) {
        return <div className="p-4 text-red-500">Error al cargar propiedades: {error.message}</div>;
    }

    return (
        <div className="w-full space-y-4">
            {isFormModalOpen && <PropertyForm property={selectedProperty} onClose={() => setIsFormModalOpen(false)} />}
            {isBulkModalOpen && <BulkUploadModal onClose={() => setIsBulkModalOpen(false)} />}

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle>Gestión de Propiedades</CardTitle>
                            <CardDescription>Administra, filtra y busca todas las propiedades del residencial.</CardDescription>
                        </div>
                        <div className="flex gap-2">
                            <Button variant="outline" onClick={() => setIsBulkModalOpen(true)}>
                                <FileUp className="mr-2 h-4 w-4" /> Importar
                            </Button>
                            <Button onClick={handleAddNew}>
                                <PlusCircle className="mr-2 h-4 w-4" /> Nueva Propiedad
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col md:flex-row items-center gap-4 mb-4">
                        <div className="relative flex-1 w-full">
                            <Input
                                placeholder="Filtrar por dirección o propietario..."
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
                            <DropdownMenuTrigger asChild><Button variant="outline">Estatus</Button></DropdownMenuTrigger>
                            <DropdownMenuContent>
                                <DropdownMenuCheckboxItem checked={statusFilter === 'all'} onCheckedChange={() => setStatusFilter('all')}>Todos</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={statusFilter === 'assigned'} onCheckedChange={() => setStatusFilter('assigned')}>Asignadas</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={statusFilter === 'available'} onCheckedChange={() => setStatusFilter('available')}>Disponibles</DropdownMenuCheckboxItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="outline">Tipo</Button></DropdownMenuTrigger>
                            <DropdownMenuContent>
                                <DropdownMenuCheckboxItem checked={typeFilter === 'all'} onCheckedChange={() => setTypeFilter('all')}>Todos</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={typeFilter === 'Casa'} onCheckedChange={() => setTypeFilter('Casa')}>Casas</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={typeFilter === 'Departamento'} onCheckedChange={() => setTypeFilter('Departamento')}>Departamentos</DropdownMenuCheckboxItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>

                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    {isSuperAdmin && <TableHead>Fraccionamiento</TableHead>}
                                    <TableHead><Button variant="ghost" onClick={() => handleSort('address')}>Dirección <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                                    <TableHead>Estatus</TableHead>
                                    <TableHead>Propietarios</TableHead>
                                    <TableHead>Vehículos</TableHead>
                                    <TableHead>Tipo</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    Array.from({ length: 5 }).map((_, i) => (
                                        <TableRow key={i}><TableCell colSpan={isSuperAdmin ? 7 : 6}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                                    ))
                                ) : filteredAndSortedProperties.length > 0 ? (
                                    filteredAndSortedProperties.map((prop) => (
                                        <TableRow key={prop.id}>
                                            {/* COLUMNA DE FRACCIONAMIENTO */}
                                            {isSuperAdmin && (
                                                <TableCell>
                                                    <div className="flex items-center gap-2 text-sm text-gray-600">
                                                        <Building2 className="h-3 w-3 text-gray-400" />
                                                        {prop.fraccionamientoId ? getFraccionamientoName(prop.fraccionamientoId) : <span className="text-xs italic text-gray-400">N/A</span>}
                                                    </div>
                                                </TableCell>
                                            )}

                                            <TableCell className="font-medium">{prop.address}</TableCell>
                                            <TableCell>
                                                <Badge variant={prop.owners && prop.owners.length > 0 ? "outline" : "default"}>
                                                    {prop.owners && prop.owners.length > 0 ? "Asignada" : "Disponible"}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-wrap gap-1">
                                                    {prop.owners && prop.owners.length > 0 ? (
                                                        prop.owners.map(owner => <Badge key={owner.id} variant="secondary">{owner.name}</Badge>)
                                                    ) : (
                                                        <span className="text-gray-400 italic">Sin Asignar</span>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="flex items-center gap-2">
                                                <Car className="h-4 w-4 text-gray-400" /> {prop.vehicles?.length || 0}
                                            </TableCell>
                                            <TableCell className="text-gray-500 capitalize">{prop.type}</TableCell>
                                            <TableCell className="text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                                                        <DropdownMenuItem onClick={() => handleEdit(prop)}><Edit className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem className="text-red-600" onClick={() => confirmDelete(prop)}><Trash className="mr-2 h-4 w-4" /> Eliminar</DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow><TableCell colSpan={isSuperAdmin ? 7 : 6} className="h-24 text-center">No se encontraron propiedades con los filtros aplicados.</TableCell></TableRow>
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
                            Esta acción no se puede deshacer. Se eliminará permanentemente la propiedad <span className="font-bold">{propertyToDelete?.address}</span> y se desvinculará de todos sus propietarios.
                        </AlertDialogDescription>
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