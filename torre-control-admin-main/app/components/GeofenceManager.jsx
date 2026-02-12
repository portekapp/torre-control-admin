'use client';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, orderBy } from 'firebase/firestore';
import dynamic from 'next/dynamic';
import React, { useEffect, useMemo, useState } from 'react';
import { db } from '@/app/utils/firebaseClient';

// --- Importaciones de Shadcn UI y Lucide Icons ---
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger, SheetClose } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
// --- AQUÍ ESTÁ LA CORRECCIÓN: 'Polygon' se reemplaza por 'Shapes' ---
import { PlusCircle, Edit, Trash, Map, Globe, Circle, Shapes, Check, X, AlertTriangle, Search, Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

// Cargar el creador de mapas dinámicamente (solo en el cliente)
const GeofenceCreator = dynamic(() => import('./GeofenceCreator'), { 
    ssr: false,
    loading: () => <Skeleton className="w-full h-[400px]" />
});

// --- Estado Inicial del Formulario ---
const initialFormData = {
    name: '',
    type: 'polygon',
    access: 'allowed',
    maxSpeed: 20,
    alertLevel: 'warning',
    active: true,
    coordinates: [],
    center: { lat: 18.8170, lng: -99.2285 },
    radius: 0.1
};

export default function GeofenceManager() {
    const [geofences, setGeofences] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const [editingGeofence, setEditingGeofence] = useState(null);
    const [formData, setFormData] = useState(initialFormData);
    const [mapCenter, setMapCenter] = useState([18.8170, -99.2285]);
    
    // --- Estados de Filtro ---
    const [filterName, setFilterName] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [filterAccess, setFilterAccess] = useState('all');

    useEffect(() => {
        const q = query(collection(db, 'geofences'), orderBy('createdAt', 'desc'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const geofencesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setGeofences(geofencesData);
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    // --- Lógica de Filtros ---
    const filteredGeofences = useMemo(() => {
        return geofences.filter(geo => {
            const nameMatch = geo.name.toLowerCase().includes(filterName.toLowerCase());
            const typeMatch = filterType === 'all' || geo.type === filterType;
            const accessMatch = filterAccess === 'all' || geo.access === filterAccess;
            return nameMatch && typeMatch && accessMatch;
        });
    }, [geofences, filterName, filterType, filterAccess]);

    // --- Función para Limpiar/Cerrar el Formulario ---
    const resetForm = () => {
        setEditingGeofence(null);
        setFormData(initialFormData);
        setIsSheetOpen(false);
    };

    // --- Handlers del Formulario ---
    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const geofenceData = {
                name: formData.name,
                type: formData.type,
                access: formData.access,
                maxSpeed: formData.maxSpeed,
                alertLevel: formData.alertLevel,
                active: formData.active,
                coordinates: formData.type === 'polygon' ?
                    formData.coordinates.map(coord => ({
                        lat: coord.lat,
                        lng: coord.lng
                    })) : [],
                center: formData.type === 'circle' ? {
                    lat: formData.center.lat,
                    lng: formData.center.lng
                } : null,
                radius: formData.type === 'circle' ? formData.radius : null,
                updatedAt: new Date(),
                createdAt: editingGeofence ? formData.createdAt : new Date()
            };

            if (editingGeofence) {
                await updateDoc(doc(db, 'geofences', editingGeofence.id), geofenceData);
            } else {
                await addDoc(collection(db, 'geofences'), geofenceData);
            }
            resetForm();
        } catch (error) {
            console.error('Error saving geofence:', error);
            alert('Error al guardar la geocerca: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handlePolygonComplete = (coordinates) => {
        setFormData(prev => ({ ...prev, coordinates: coordinates }));
    };

    const handleCircleComplete = (center, radius) => {
        setFormData(prev => ({ ...prev, center: center, radius: radius }));
    };

    // --- Handlers de la Lista ---
    const handleEdit = (geofence) => {
        setEditingGeofence(geofence);
        setFormData({
            ...geofence,
            coordinates: geofence.coordinates || [],
            center: geofence.center || { lat: 18.8170, lng: -99.2285 }
        });
        setIsSheetOpen(true);

        if (geofence.type === 'polygon' && geofence.coordinates.length > 0) {
            setMapCenter([geofence.coordinates[0].lat, geofence.coordinates[0].lng]);
        } else if (geofence.type === 'circle' && geofence.center) {
            setMapCenter([geofence.center.lat, geofence.center.lng]);
        }
    };

    const confirmDelete = (geofence) => {
        setItemToDelete(geofence);
        setIsAlertOpen(true);
    };

    const handleDelete = async () => {
        if (!itemToDelete) return;
        try {
            await deleteDoc(doc(db, 'geofences', itemToDelete.id));
        } catch (error) {
            console.error('Error deleting geofence:', error);
            alert('Error al eliminar la geocerca: ' + error.message);
        } finally {
            setIsAlertOpen(false);
            setItemToDelete(null);
        }
    };

    const handleToggleActive = async (geofence) => {
        try {
            await updateDoc(doc(db, 'geofences', geofence.id), {
                active: !geofence.active
            });
        } catch (error) {
            console.error('Error toggling active state:', error);
            alert('Error al cambiar el estado: ' + error.message);
        }
    };

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle>Administrar Geocercas</CardTitle>
                    <CardDescription>Crea, edita y administra las zonas del residencial.</CardDescription>
                </div>
                <Button onClick={() => { setEditingGeofence(null); setFormData(initialFormData); setIsSheetOpen(true); }}>
                    <PlusCircle className="mr-2 h-4 w-4" /> Nueva Geocerca
                </Button>
            </CardHeader>
            <CardContent>
                <div className="flex items-center gap-4 mb-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                        <Input placeholder="Buscar por nombre..." value={filterName} onChange={(e) => setFilterName(e.target.value)} className="pl-10" />
                    </div>
                    <Select value={filterType} onValueChange={setFilterType}>
                        <SelectTrigger className="w-[180px]"><SelectValue placeholder="Filtrar por tipo" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todos los Tipos</SelectItem>
                            <SelectItem value="polygon">Polígono</SelectItem>
                            <SelectItem value="circle">Círculo</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select value={filterAccess} onValueChange={setFilterAccess}>
                        <SelectTrigger className="w-[180px]"><SelectValue placeholder="Filtrar por acceso" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todos los Accesos</SelectItem>
                            <SelectItem value="allowed">Permitido</SelectItem>
                            <SelectItem value="restricted">Restringido</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-[100px]">Estado</TableHead>
                                <TableHead>Nombre</TableHead>
                                <TableHead>Tipo</TableHead>
                                <TableHead>Acceso</TableHead>
                                <TableHead>Vel. Máx.</TableHead>
                                <TableHead className="text-right">Acciones</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow><TableCell colSpan={6}><Skeleton className="h-12 w-full" /></TableCell></TableRow>
                            ) : filteredGeofences.length > 0 ? (
                                filteredGeofences.map(geofence => (
                                    <TableRow key={geofence.id}>
                                        <TableCell>
                                            <Badge variant={geofence.active ? "default" : "outline"} className={geofence.active ? "bg-green-100 text-green-800 border-green-200" : ""}>
                                                {geofence.active ? <Check className="mr-2 h-4 w-4" /> : <X className="mr-2 h-4 w-4" />}
                                                {geofence.active ? 'Activa' : 'Inactiva'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="font-medium">{geofence.name}</TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                {/* --- AQUÍ ESTÁ LA CORRECCIÓN: 'Polygon' se reemplaza por 'Shapes' --- */}
                                                {geofence.type === 'polygon' ? <Shapes className="h-4 w-4 text-gray-500" /> : <Circle className="h-4 w-4 text-gray-500" />}
                                                <span className="capitalize">{geofence.type}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={geofence.access === 'allowed' ? "outline" : "destructive"} className={geofence.access === 'allowed' ? "text-green-700 border-green-200" : ""}>
                                                {geofence.access === 'allowed' ? 'Permitido' : 'Restringido'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>{geofence.maxSpeed} km/h</TableCell>
                                        <TableCell className="text-right">
                                            <Switch checked={geofence.active} onCheckedChange={() => handleToggleActive(geofence)} className="mr-4" />
                                            <Button variant="ghost" size="icon" onClick={() => handleEdit(geofence)}><Edit className="h-4 w-4" /></Button>
                                            <Button variant="ghost" size="icon" onClick={() => confirmDelete(geofence)}><Trash className="h-4 w-4 text-red-600" /></Button>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow><TableCell colSpan={6} className="h-24 text-center">No se encontraron geocercas con los filtros aplicados.</TableCell></TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>

            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                <SheetContent className="p-6 sm:max-w-2xl w-full overflow-y-auto">
                    <SheetHeader>
                        <SheetTitle>{editingGeofence ? 'Editar Geocerca' : 'Crear Nueva Geocerca'}</SheetTitle>
                        <SheetDescription>
                            {editingGeofence ? 'Modifica los detalles de la geocerca.' : 'Define una nueva zona en el mapa y sus reglas.'}
                        </SheetDescription>
                    </SheetHeader>
                    <form onSubmit={handleSubmit} className="space-y-4 py-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label htmlFor="name" className="mb-1">Nombre *</Label>
                                <Input id="name" value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} required />
                            </div>
                            <div>
                                <Label htmlFor="type" className="mb-1">Tipo</Label>
                                <Select value={formData.type} onValueChange={(value) => setFormData(p => ({ ...p, type: value }))}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="polygon">Polígono</SelectItem>
                                        <SelectItem value="circle">Círculo</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label htmlFor="access" className="mb-1">Acceso</Label>
                                <Select value={formData.access} onValueChange={(value) => setFormData(p => ({ ...p, access: value }))}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="allowed">Permitido</SelectItem>
                                        <SelectItem value="restricted">Restringido</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label htmlFor="maxSpeed" className="mb-1">Velocidad Máx. (km/h)</Label>
                                <Input id="maxSpeed" type="number" value={formData.maxSpeed} onChange={(e) => setFormData(p => ({ ...p, maxSpeed: parseInt(e.target.value) }))} />
                            </div>
                        </div>

                        <div>
                            <Label className="block text-sm font-medium text-gray-700 mb-2">
                                {formData.type === 'polygon' ? 'Dibuja el polígono en el mapa (mín. 3 puntos)' : 'Dibuja el círculo en el mapa'}
                            </Label>
                            <GeofenceCreator
                                center={mapCenter}
                                geofenceType={formData.type}
                                existingPolygon={editingGeofence && formData.type === 'polygon' ? formData.coordinates : []}
                                existingCircle={editingGeofence && formData.type === 'circle' ? { center: formData.center, radius: formData.radius } : null}
                                onPolygonComplete={handlePolygonComplete}
                                onCircleComplete={handleCircleComplete}
                                isEditing={!!editingGeofence}
                            />
                        </div>

                        <div className="flex justify-end space-x-3 pt-4">
                            <Button type="button" variant="outline" onClick={resetForm}>Cancelar</Button>
                            <Button
                                type="submit"
                                disabled={loading || (formData.type === 'polygon' && formData.coordinates.length < 3)}
                            >
                                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {editingGeofence ? 'Actualizar' : 'Crear'}
                            </Button>
                        </div>
                    </form>
                </SheetContent>
            </Sheet>
            
            <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás seguro de que quieres eliminar esta geocerca?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción no se puede deshacer. Se eliminará permanentemente la geocerca <span className="font-bold">{itemToDelete?.name}</span>.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">Sí, eliminar</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Card>
    );
}