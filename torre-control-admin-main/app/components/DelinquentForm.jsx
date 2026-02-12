"use client";
import { addDoc, collection, doc, getDoc, getDocs, query, runTransaction, setDoc, where } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { useCollection } from 'react-firebase-hooks/firestore';
import { db } from '../utils/firebaseClient';
import moment from 'moment';

// --- Importaciones de Shadcn UI y Lucide Icons ---
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Switch } from "@/components/ui/switch";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { Loader2, CalendarIcon, Clock, CheckCircle, ShieldCheck, MoreHorizontal, ChevronsUpDown } from 'lucide-react';

export default function DelinquentForm({ delinquent, onClose }) {
    const [formData, setFormData] = useState({
        userId: '',
        propertyId: '',
        type: 'rule_violation',
        reason: '',
        message: '',
        sanctionDate: new Date(),
        verbalConsequence: '',
        verbalConsequenceDuration: 0,
        regulationReference: '',
        amount: 0,
        hasMonetaryFine: false,
        status: 'pending',
        notifyGuard: false,
        restrictAccess: false,
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const isEditing = !!delinquent;

    const [colonoProperties, setColonoProperties] = useState([]);
    const [loadingColonoProperties, setLoadingColonoProperties] = useState(false);

    const [colonos, loadingColonos] = useCollection(query(collection(db, 'users'), where('role', '==', 'colono')));
    // 1. OBTENER EL CATÁLOGO DE REGLAMENTO
    const [regulations, loadingRegulations] = useCollection(collection(db, 'regulations'));

    useEffect(() => {
        if (isEditing && delinquent) {
            setFormData({
                userId: delinquent.associatedUserIds ? delinquent.associatedUserIds[0] : '',
                propertyId: delinquent.propertyId || '',
                type: delinquent.type || 'rule_violation',
                reason: delinquent.reason || '',
                message: delinquent.message || '',
                sanctionDate: delinquent.sanctionDate?.toDate() || new Date(),
                verbalConsequence: delinquent.verbalConsequence || '',
                verbalConsequenceDuration: delinquent.verbalConsequenceDuration || 0,
                regulationReference: delinquent.regulationReference || '',
                amount: delinquent.amount || 0,
                hasMonetaryFine: delinquent.amount > 0,
                status: delinquent.status || 'pending',
                notifyGuard: delinquent.notifyGuard || false,
                restrictAccess: delinquent.restrictAccess || false,
            });
        }
    }, [delinquent, isEditing]);

    useEffect(() => {
        const fetchColonoProperties = async () => {
            if (!formData.userId) {
                setColonoProperties([]);
                if (!isEditing) setFormData(p => ({ ...p, propertyId: '' }));
                return;
            }
            setLoadingColonoProperties(true);
            try {
                const userRef = doc(db, 'users', formData.userId);
                const userSnap = await getDoc(userRef);
                if (userSnap.exists()) {
                    const propertyIds = userSnap.data().propertyIds || [];
                    if (propertyIds.length > 0) {
                        const propertiesQuery = query(collection(db, 'properties'), where('__name__', 'in', propertyIds));
                        const propertiesSnapshot = await getDocs(propertiesQuery);
                        setColonoProperties(propertiesSnapshot.docs.map(d => ({ id: d.id, ...d.data() })));
                    } else {
                        setColonoProperties([]);
                    }
                }
            } catch (err) {
                console.error("Error fetching colono properties:", err);
            } finally {
                setLoadingColonoProperties(false);
            }
        };
        fetchColonoProperties();
    }, [formData.userId, isEditing]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!formData.propertyId || !formData.reason) {
            setError('Debes seleccionar una propiedad y especificar un motivo.');
            return;
        }
        setIsSubmitting(true);
        try {
            await runTransaction(db, async (transaction) => {
                const propertyRef = doc(db, 'properties', formData.propertyId);
                const propertySnap = await transaction.get(propertyRef);
                if (!propertySnap.exists()) throw new Error("La propiedad seleccionada no existe.");

                const associatedUsers = propertySnap.data().owners || [];
                const associatedUserIds = associatedUsers.map(owner => owner.id);

                const dataToSave = {
                    ...formData,
                    amount: formData.hasMonetaryFine ? parseFloat(formData.amount) || 0 : 0,
                    propertyAddress: propertySnap.data().address || propertySnap.data().propertyIdentifier,
                    associatedUserIds: associatedUserIds,
                    updatedAt: new Date(),
                };
                delete dataToSave.userId;

                const sanctionRef = isEditing ? doc(db, 'sanctions', delinquent.id) : doc(collection(db, 'sanctions'));

                if (!isEditing) {
                    dataToSave.createdAt = new Date();
                }

                transaction.set(sanctionRef, dataToSave, { merge: true });

                for (const userId of associatedUserIds) {
                    const userRef = doc(db, 'users', userId);
                    if (formData.restrictAccess) {
                        transaction.update(userRef, { status: 'bloqueado' });
                    } else if (isEditing && delinquent.restrictAccess) {
                        transaction.update(userRef, { status: 'activo' });
                    }
                }
            });
            onClose();
        } catch (err) {
            setError("Error al guardar el registro: " + err.message);
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'pending': return <Clock className="h-4 w-4" />;
            case 'paid': return <CheckCircle className="h-4 w-4" />;
            case 'resolved': return <ShieldCheck className="h-4 w-4" />;
            default: return <MoreHorizontal className="h-4 w-4" />;
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'pending': return 'text-yellow-600';
            case 'paid': return 'text-green-600';
            case 'resolved': return 'text-blue-600';
            default: return 'text-gray-600';
        }
    };

    return (
        <Dialog open={true} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Editar Sanción' : 'Registrar Nueva Sanción'}</DialogTitle>
                    <DialogDescription>
                        Selecciona el colono, la propiedad afectada y detalla la incidencia.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit}>
                    <Tabs defaultValue="details" className="w-full">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="details">Detalles de la Incidencia</TabsTrigger>
                            <TabsTrigger value="consequences">Consecuencias y Acciones</TabsTrigger>
                        </TabsList>

                        <TabsContent value="details" className="space-y-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="userId" className="text-right">Colono *</Label>
                                <Select value={formData.userId} onValueChange={(value) => setFormData(p => ({ ...p, userId: value }))} disabled={isEditing || loadingColonos}>
                                    <SelectTrigger className="col-span-3"><SelectValue placeholder="Selecciona un colono..." /></SelectTrigger>
                                    <SelectContent>
                                        {colonos && colonos.docs.map(colono => (
                                            <SelectItem key={colono.id} value={colono.id}>{colono.data().name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="propertyId" className="text-right">Propiedad *</Label>
                                <Select value={formData.propertyId} onValueChange={(value) => setFormData(p => ({ ...p, propertyId: value }))} disabled={!formData.userId || loadingColonoProperties}>
                                    <SelectTrigger className="col-span-3">
                                        <SelectValue placeholder={!formData.userId ? "Primero selecciona un colono" : "Selecciona una propiedad..."} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {colonoProperties.map(prop => (
                                            <SelectItem key={prop.id} value={prop.id}>{prop.address || prop.propertyIdentifier}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            {isEditing && (
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="status" className="text-right">Estado</Label>
                                    <Select value={formData.status} onValueChange={(value) => setFormData(p => ({ ...p, status: value }))}>
                                        <SelectTrigger className={cn("col-span-3", getStatusColor(formData.status))}>
                                            <div className="flex items-center gap-2">
                                                {getStatusIcon(formData.status)}
                                                <SelectValue placeholder="Selecciona un estado" />
                                            </div>
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="pending"><div className="flex items-center gap-2 text-yellow-600"><Clock className="h-4 w-4" /><span>Pendiente</span></div></SelectItem>
                                            <SelectItem value="paid"><div className="flex items-center gap-2 text-green-600"><CheckCircle className="h-4 w-4" /><span>Pagado</span></div></SelectItem>
                                            <SelectItem value="resolved"><div className="flex items-center gap-2 text-blue-600"><ShieldCheck className="h-4 w-4" /><span>Resuelto</span></div></SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="sanctionDate" className="text-right">Fecha de la Falta</Label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant={"outline"} className={cn("col-span-3 justify-start text-left font-normal", !formData.sanctionDate && "text-muted-foreground")}>
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {formData.sanctionDate ? moment(formData.sanctionDate).format('LL') : <span>Selecciona una fecha</span>}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={formData.sanctionDate} onSelect={(date) => setFormData(p => ({ ...p, sanctionDate: date }))} initialFocus /></PopoverContent>
                                </Popover>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="type" className="text-right">Tipo de Falta</Label>
                                <Select value={formData.type} onValueChange={(value) => setFormData(p => ({ ...p, type: value }))}>
                                    <SelectTrigger className="col-span-3"><SelectValue placeholder="Selecciona un tipo" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="delinquency">Adeudo de Cuota</SelectItem>
                                        <SelectItem value="rule_violation">Infracción de Reglas</SelectItem>
                                        <SelectItem value="damage">Daño a Áreas Comunes</SelectItem>
                                        <SelectItem value="other">Otro</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid grid-cols-4 items-start gap-4">
                                <Label htmlFor="regulationReference" className="text-right pt-2">Ref. al Reglamento</Label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" className="col-span-3 justify-between">
                                            {formData.regulationReference || "Seleccionar falta..."}
                                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-[450px] p-0">
                                        <Command>
                                            <CommandInput placeholder="Buscar por código o título..." />
                                            <CommandList>
                                                <CommandEmpty>No se encontró ninguna falta.</CommandEmpty>
                                                <CommandGroup>
                                                    {regulations && regulations.docs.map(reg => (
                                                        <CommandItem
                                                            key={reg.id}
                                                            value={`${reg.data().code} - ${reg.data().title}`}
                                                            onSelect={() => {
                                                                setFormData(p => ({
                                                                    ...p,
                                                                    regulationReference: reg.data().code,
                                                                    reason: reg.data().title
                                                                }));
                                                                document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
                                                            }}
                                                        >
                                                            {reg.data().code} - {reg.data().title}
                                                        </CommandItem>
                                                    ))}
                                                </CommandGroup>
                                            </CommandList>
                                        </Command>
                                    </PopoverContent>
                                </Popover>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="reason" className="text-right">Motivo *</Label>
                                <Input id="reason" value={formData.reason} onChange={(e) => setFormData(p => ({ ...p, reason: e.target.value }))} className="col-span-3" placeholder="Descripción breve de la falta" />
                            </div>
                            <div className="grid grid-cols-4 items-start gap-4">
                                <Label htmlFor="message" className="text-right pt-2">Mensaje Adicional</Label>
                                <Textarea id="message" value={formData.message} onChange={(e) => setFormData(p => ({ ...p, message: e.target.value }))} className="col-span-3" placeholder="Mensaje detallado para el colono (opcional)..." />
                            </div>
                        </TabsContent>

                        <TabsContent value="consequences" className="space-y-6 py-4">
                            <div className="grid grid-cols-4 items-start gap-4">
                                <Label htmlFor="verbalConsequence" className="text-right pt-2">Consecuencia Verbal</Label>
                                <Textarea id="verbalConsequence" value={formData.verbalConsequence} onChange={(e) => setFormData(p => ({ ...p, verbalConsequence: e.target.value }))} className="col-span-3" placeholder="Ej: Suspensión de uso de áreas comunes" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="verbalConsequenceDuration" className="text-right">Duración (días)</Label>
                                <Input id="verbalConsequenceDuration" type="number" value={formData.verbalConsequenceDuration} onChange={(e) => setFormData(p => ({ ...p, verbalConsequenceDuration: parseInt(e.target.value) || 0 }))} className="col-span-3" placeholder="0" />
                            </div>
                            <Separator />
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">Consecuencia Económica</Label>
                                <div className="col-span-3 flex items-center space-x-2">
                                    <Checkbox id="hasMonetaryFine" checked={formData.hasMonetaryFine} onCheckedChange={(checked) => setFormData(p => ({ ...p, hasMonetaryFine: checked }))} />
                                    <label htmlFor="hasMonetaryFine" className="text-sm font-medium">Aplicar multa monetaria</label>
                                </div>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="amount" className="text-right">Monto (MXN)</Label>
                                <Input id="amount" type="number" value={formData.amount} onChange={(e) => setFormData(p => ({ ...p, amount: e.target.value }))} className="col-span-3" placeholder="0.00" disabled={!formData.hasMonetaryFine} />
                            </div>
                            <Separator />
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="notifyGuard" className="text-right">Notificar a Guardia</Label>
                                <Switch id="notifyGuard" checked={formData.notifyGuard} onCheckedChange={(checked) => setFormData(p => ({ ...p, notifyGuard: checked }))} />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="restrictAccess" className="text-right text-red-600">Restringir Acceso</Label>
                                <Switch id="restrictAccess" checked={formData.restrictAccess} onCheckedChange={(checked) => setFormData(p => ({ ...p, restrictAccess: checked }))} />
                            </div>
                        </TabsContent>
                    </Tabs>

                    {error && <p className="text-sm text-red-500 text-center py-2">{error}</p>}
                </form>

                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancelar</Button>
                    <Button type="submit" onClick={handleSubmit} disabled={isSubmitting}>
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {isSubmitting ? 'Guardando...' : 'Guardar Sanción'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}