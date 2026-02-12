"use client";
import { collection, deleteDoc, doc, query, orderBy } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import React, { useMemo, useState } from 'react';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { db } from '@/app/utils/firebaseClient';
import { useCollection } from 'react-firebase-hooks/firestore';

// 1. IMPORTAR HOOKS
import { useTenantQuery } from '@/app/hooks/useTenantQuery';
import { useAuth } from '@/app/contexts/AuthContext';

// --- Componentes de Shadcn UI y Lucide Icons ---
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from '@/components/ui/input';
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Edit, MoreHorizontal, PlusCircle, Trash, View, Building2 } from 'lucide-react';

// --- Modales Personalizados ---
import AmenityForm from '@/app/components/AmenityForm';
import ReservationDetailModal from '@/app/components/ReservationDetailModal';

moment.locale('es');
const localizer = momentLocalizer(moment);

// --- FUNCIÓN AUXILIAR PARA FORMATEAR MINUTOS ---
const formatDuration = (minutes) => {
    if (!minutes) return 'N/A';
    if (minutes < 60) return `${minutes} min`;
    const hours = minutes / 60;
    return `${hours} hr${hours > 1 ? 's' : ''}`;
};


export default function AmenidadesPage() {
    const { user } = useAuth();
    const isSuperAdmin = user?.role === 'admin';

    // --- DATA FETCHING ---
    const [amenitiesSnapshot, amenitiesLoading] = useTenantQuery('amenities', null);
    const [reservationsSnapshot, reservationsLoading] = useTenantQuery('reservations', 'startTime', 'desc');

    // Cargar Fraccionamientos (Solo Super Admin)
    const [fraccionamientosSnapshot] = useCollection(
        isSuperAdmin ? query(collection(db, 'fraccionamientos'), orderBy('name')) : null
    );

    const fraccionamientos = useMemo(() => {
        return fraccionamientosSnapshot?.docs.map(doc => ({ id: doc.id, ...doc.data() })) || [];
    }, [fraccionamientosSnapshot]);

    // --- State Management ---
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [selectedAmenity, setSelectedAmenity] = useState(null);
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);

    // --- Filtros ---
    const [filter, setFilter] = useState(''); // Filtro de texto para amenidades
    const [reservationFilter, setReservationFilter] = useState(''); // Filtro de texto para reservaciones
    const [reservationStatusFilter, setReservationStatusFilter] = useState('upcoming');
    const [fraccionamientoFilter, setFraccionamientoFilter] = useState('all'); // Filtro global de fraccionamiento

    // Paginación Reservaciones
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 5;

    // Helper para nombre de fraccionamiento
    const getFraccionamientoName = (id) => {
        const found = fraccionamientos.find(f => f.id === id);
        return found ? found.name : '...';
    };

    // --- FILTRADO DE AMENIDADES (Tabla Superior) ---
    const filteredAmenities = useMemo(() => {
        if (!amenitiesSnapshot) return [];
        const data = amenitiesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        return data.filter(item => {
            const textMatch = item.name.toLowerCase().includes(filter.toLowerCase());
            // Filtro Super Admin
            const fracMatch = isSuperAdmin
                ? (fraccionamientoFilter === 'all' || item.fraccionamientoId === fraccionamientoFilter)
                : true;
            return textMatch && fracMatch;
        });
    }, [amenitiesSnapshot, filter, fraccionamientoFilter, isSuperAdmin]);


    // --- FILTRADO DE RESERVACIONES (Tabla Inferior y Calendario) ---
    const filteredReservations = useMemo(() => {
        if (!reservationsSnapshot) return [];
        const now = new Date();

        const data = reservationsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        return data.filter(item => {
            // Filtro de Texto
            const searchMatch = item.userName?.toLowerCase().includes(reservationFilter.toLowerCase()) ||
                item.amenityName?.toLowerCase().includes(reservationFilter.toLowerCase());

            // Filtro de Estado (Próximas/Pasadas)
            const statusMatch = reservationStatusFilter === 'all' ||
                (reservationStatusFilter === 'upcoming' && item.startTime?.toDate() >= now) ||
                (reservationStatusFilter === 'past' && item.startTime?.toDate() < now);

            // Filtro Super Admin
            const fracMatch = isSuperAdmin
                ? (fraccionamientoFilter === 'all' || item.fraccionamientoId === fraccionamientoFilter)
                : true;

            return searchMatch && statusMatch && fracMatch;
        });
    }, [reservationsSnapshot, reservationFilter, reservationStatusFilter, fraccionamientoFilter, isSuperAdmin]);

    // --- Paginación ---
    const paginatedReservations = useMemo(() => {
        const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
        return filteredReservations.slice(startIndex, startIndex + ITEMS_PER_PAGE);
    }, [filteredReservations, currentPage]);
    const totalPages = Math.ceil(filteredReservations.length / ITEMS_PER_PAGE);

    // --- Eventos para Calendario (Usan los datos ya filtrados) ---
    const events = useMemo(() => filteredReservations.map(data => ({
        title: `${data.amenityName} - ${data.userName}`,
        start: data.startTime?.toDate(),
        end: data.endTime?.toDate(),
        resource: data
    })).filter(event => event.start && event.end), [filteredReservations]);


    // --- Handlers ---
    const handleEditAmenity = (amenity) => { setSelectedAmenity(amenity); setIsFormModalOpen(true); };
    const handleAddNewAmenity = () => { setSelectedAmenity(null); setIsFormModalOpen(true); };
    const handleEventClick = (event) => { setSelectedEvent(event.resource); setIsDetailModalOpen(true); };

    const confirmDelete = (item, type) => { setItemToDelete({ ...item, type }); setIsAlertOpen(true); };

    const handleDelete = async () => {
        if (!itemToDelete) return;
        try {
            const collectionName = itemToDelete.type === 'amenity' ? 'amenities' : 'reservations';
            await deleteDoc(doc(db, collectionName, itemToDelete.id));
        } catch (err) {
            console.error("Error deleting item:", err);
        } finally {
            setIsAlertOpen(false);
            setItemToDelete(null);
        }
    };

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Gestión de Amenidades</h1>
                    <p className="text-gray-500">Administra las amenidades, sus reglas y visualiza el calendario de reservaciones.</p>
                </div>

                {/* SELECTOR GLOBAL DE FRACCIONAMIENTO (SUPER ADMIN) */}
                <div className="flex gap-4 items-center">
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
                    <Button onClick={handleAddNewAmenity}><PlusCircle className="mr-2 h-4 w-4" /> Nueva Amenidad</Button>
                </div>
            </div>

            {/* Modales */}
            {isFormModalOpen && <AmenityForm amenity={selectedAmenity} onClose={() => setIsFormModalOpen(false)} />}
            {isDetailModalOpen && <ReservationDetailModal event={selectedEvent} onClose={() => setIsDetailModalOpen(false)} />}

            {/* Tabla de Amenidades */}
            <Card>
                <CardHeader>
                    <div className="flex justify-between items-center">
                        <CardTitle>Amenidades Registradas</CardTitle>
                        <Input
                            placeholder="Buscar amenidad..."
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="max-w-xs h-8"
                        />
                    </div>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                {isSuperAdmin && <TableHead>Fraccionamiento</TableHead>}
                                <TableHead>Amenidad</TableHead>
                                <TableHead>Duración Bloque</TableHead>
                                <TableHead>Bloques/Día</TableHead>
                                <TableHead>Anticipación (Días)</TableHead>
                                <TableHead className="text-right">Acciones</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {amenitiesLoading ? Array.from({ length: 3 }).map((_, i) => (
                                <TableRow key={i}><TableCell colSpan={isSuperAdmin ? 6 : 5}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                            )) : filteredAmenities.length > 0 ? filteredAmenities.map(amenity => (
                                <TableRow key={amenity.id}>
                                    {isSuperAdmin && (
                                        <TableCell>
                                            <div className="flex items-center gap-2 text-sm text-gray-600">
                                                <Building2 className="h-3 w-3 text-gray-400" />
                                                {amenity.fraccionamientoId ? getFraccionamientoName(amenity.fraccionamientoId) : <span className="text-xs italic text-gray-400">N/A</span>}
                                            </div>
                                        </TableCell>
                                    )}
                                    <TableCell className="font-medium flex items-center gap-4">
                                        <Avatar>
                                            <AvatarImage src={amenity.imageUrl} className="object-cover" />
                                            <AvatarFallback>{amenity.name.substring(0, 2)}</AvatarFallback>
                                        </Avatar>
                                        {amenity.name}
                                    </TableCell>
                                    <TableCell>{formatDuration(amenity.rules?.durationSlotMinutes)}</TableCell>
                                    <TableCell>{amenity.rules?.maxSlotsPerDay}</TableCell>
                                    <TableCell>{amenity.rules?.maxAdvanceDays}</TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem onClick={() => handleEditAmenity(amenity)}><Edit className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>
                                                <DropdownMenuItem className="text-red-600" onClick={() => confirmDelete(amenity, 'amenity')}><Trash className="mr-2 h-4 w-4" /> Eliminar</DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            )) : <TableRow><TableCell colSpan={isSuperAdmin ? 6 : 5} className="h-24 text-center">No se encontraron amenidades.</TableCell></TableRow>}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            {/* Calendario de Reservaciones */}
            <Card>
                <CardHeader><CardTitle>Calendario de Reservaciones</CardTitle></CardHeader>
                <CardContent className="h-[600px]">
                    {reservationsLoading ? <Skeleton className="h-full w-full" /> : (
                        <Calendar
                            localizer={localizer}
                            events={events}
                            startAccessor="start"
                            endAccessor="end"
                            onSelectEvent={handleEventClick}
                            messages={{ next: "Sig", previous: "Ant", today: "Hoy", month: "Mes", week: "Semana", day: "Día" }}
                        />
                    )}
                </CardContent>
            </Card>

            {/* Listado de Reservaciones con Filtros */}
            <Card>
                <CardHeader>
                    <CardTitle>Listado de Reservaciones</CardTitle>
                    <CardDescription>Busca y gestiona todas las reservaciones.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center gap-4 mb-4">
                        <Input placeholder="Buscar por colono o amenidad..." value={reservationFilter} onChange={(e) => setReservationFilter(e.target.value)} className="max-w-sm" />
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="outline">Estatus: <span className="capitalize ml-2">{reservationStatusFilter}</span></Button></DropdownMenuTrigger>
                            <DropdownMenuContent>
                                <DropdownMenuCheckboxItem checked={reservationStatusFilter === 'upcoming'} onCheckedChange={() => setReservationStatusFilter('upcoming')}>Próximas</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={reservationStatusFilter === 'past'} onCheckedChange={() => setReservationStatusFilter('past')}>Pasadas</DropdownMenuCheckboxItem>
                                <DropdownMenuCheckboxItem checked={reservationStatusFilter === 'all'} onCheckedChange={() => setReservationStatusFilter('all')}>Todas</DropdownMenuCheckboxItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    {isSuperAdmin && <TableHead>Fraccionamiento</TableHead>}
                                    <TableHead>Amenidad</TableHead>
                                    <TableHead>Colono</TableHead>
                                    <TableHead>Fecha de Inicio</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {reservationsLoading ? Array.from({ length: 5 }).map((_, i) => (
                                    <TableRow key={i}><TableCell colSpan={isSuperAdmin ? 5 : 4}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                                )) : paginatedReservations.length > 0 ? paginatedReservations.map(reservation => (
                                    <TableRow key={reservation.id}>
                                        {isSuperAdmin && (
                                            <TableCell>
                                                <div className="flex items-center gap-2 text-sm text-gray-600">
                                                    <Building2 className="h-3 w-3 text-gray-400" />
                                                    {reservation.fraccionamientoId ? getFraccionamientoName(reservation.fraccionamientoId) : <span className="text-xs italic text-gray-400">N/A</span>}
                                                </div>
                                            </TableCell>
                                        )}
                                        <TableCell className="font-medium">{reservation.amenityName}</TableCell>
                                        <TableCell>{reservation.userName}</TableCell>
                                        <TableCell>{moment(reservation.startTime?.toDate()).format('LLL')}</TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onClick={() => handleEventClick({ resource: reservation })}><View className="mr-2 h-4 w-4" /> Ver Detalles</DropdownMenuItem>
                                                    <DropdownMenuItem className="text-red-600" onClick={() => confirmDelete(reservation, 'reservation')}><Trash className="mr-2 h-4 w-4" /> Cancelar</DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                )) : <TableRow><TableCell colSpan={isSuperAdmin ? 5 : 4} className="h-24 text-center">No se encontraron reservaciones.</TableCell></TableRow>}
                            </TableBody>
                        </Table>
                    </div>
                    <div className="flex items-center justify-end space-x-2 py-4">
                        <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Anterior</Button>
                        <span className="text-sm">Página {currentPage} de {totalPages || 1}</span>
                        <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages || totalPages === 0}>Siguiente</Button>
                    </div>
                </CardContent>
            </Card>

            {/* Modal de Confirmación */}
            <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                        <AlertDialogDescription>Esta acción no se puede deshacer y eliminará permanentemente el registro.</AlertDialogDescription>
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