"use client";
import React, { useEffect, useState, useMemo } from 'react';
import { collection, getDocs, query, where, orderBy, limit, doc, getDoc } from 'firebase/firestore';
import moment from 'moment';
import 'moment/locale/es';
import { db, auth } from '@/app/utils/firebaseClient';
import { useAuth } from '@/app/contexts/AuthContext';

// --- Componentes de Shadcn UI ---
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

// --- Iconos ---
import { Users, Building, Car, ShieldAlert, Mail, ArrowUpRight, ArrowDownRight, Activity, CalendarCheck } from 'lucide-react';

// --- Gráficos (Recharts) ---
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    PieChart, Pie, Cell, LineChart, Line, AreaChart, Area
} from 'recharts';

moment.locale('es');

// --- Colores para Gráficos ---
const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

// --- Componente de Tarjeta de Estadística Mejorado ---
const StatCard = ({ title, value, icon: Icon, color, trend, description }) => (
    <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{title}</CardTitle>
            <Icon className={`h-4 w-4 ${color}`} />
        </CardHeader>
        <CardContent>
            <div className="text-2xl font-bold">{value}</div>
            <p className="text-xs text-muted-foreground flex items-center mt-1">
                {trend === 'up' ? <ArrowUpRight className="h-4 w-4 text-green-500 mr-1" /> : <ArrowDownRight className="h-4 w-4 text-red-500 mr-1" />}
                {description}
            </p>
        </CardContent>
    </Card>
);

export default function DashboardPage() {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [timeRange, setTimeRange] = useState('today'); // 'today', 'week', 'month'

    // --- Estados de Datos ---
    const [stats, setStats] = useState({
        totalColonos: 0,
        occupiedProperties: 0,
        totalProperties: 0,
        visitsToday: 0,
        visitsActive: 0,
        pendingSanctions: 0,
        todayReservations: 0,
        pendingRequests: 0,
    });

    // --- Datos para Gráficos ---
    const [visitsByTypeData, setVisitsByTypeData] = useState([]);
    const [visitsTimelineData, setVisitsTimelineData] = useState([]);
    const [propertyStatusData, setPropertyStatusData] = useState([]);

    // --- Listas Recientes ---
    const [recentLogs, setRecentLogs] = useState([]);

    useEffect(() => {
        const fetchDashboardData = async () => {
            if (!user) return;
            setLoading(true);

            try {
                // 1. Definir Filtros Base (Tenant)
                const isLocalAdmin = user.role === 'fraccionamiento_admin';
                const fracId = user.fraccionamientoId;

                // Helper para aplicar filtro de tenant si es necesario
                const applyTenantFilter = (q) => {
                    if (isLocalAdmin && fracId) {
                        return query(q, where('fraccionamientoId', '==', fracId));
                    }
                    return q;
                };

                // Definir rangos de tiempo
                const startOfDay = moment().startOf('day').toDate();
                const endOfDay = moment().endOf('day').toDate();
                const startOfWeek = moment().startOf('week').toDate();
                const startOfMonth = moment().startOf('month').toDate();

                // --- CONSULTAS PARALELAS OPTIMIZADAS ---

                // A. Usuarios (Colonos)
                const usersQuery = applyTenantFilter(query(collection(db, 'users'), where('role', '==', 'colono')));

                // B. Propiedades
                const propertiesQuery = applyTenantFilter(collection(db, 'properties'));

                // C. Visitas (Hoy)
                let visitsTodayQuery = query(collection(db, 'visits'), where('visitDate', '>=', startOfDay), where('visitDate', '<=', endOfDay));
                visitsTodayQuery = applyTenantFilter(visitsTodayQuery);

                // D. Visitas (Activas - En sitio)
                let visitsActiveQuery = query(collection(db, 'visits'), where('status', '==', 'active'), where('track', '==', 'in'));
                visitsActiveQuery = applyTenantFilter(visitsActiveQuery);

                // E. Sanciones Pendientes
                let sanctionsQuery = query(collection(db, 'sanctions'), where('status', '==', 'pending'));
                sanctionsQuery = applyTenantFilter(sanctionsQuery);

                // F. Solicitudes Pendientes
                let requestsQuery = query(collection(db, 'visits'), where('status', '==', 'pending_approval'));
                requestsQuery = applyTenantFilter(requestsQuery);

                // G. Bitácora Reciente (Últimos 10 accesos)
                let logsQuery = query(collection(db, 'accessLogs'), orderBy('timestamp', 'desc'), limit(10));
                // Nota: accessLogs también debería tener fraccionamientoId para filtrar correctamente
                if (isLocalAdmin && fracId) {
                    logsQuery = query(collection(db, 'accessLogs'), where('fraccionamientoId', '==', fracId), orderBy('timestamp', 'desc'), limit(10));
                }

                // H. Datos para Gráficos (Histórico de Visitas - Últimos 7 días)
                // Para simplificar en este ejemplo, usaremos una consulta más amplia y procesaremos en cliente
                // En producción, se recomienda usar agregaciones de servidor o contadores dedicados.
                let visitsHistoryQuery = query(collection(db, 'visits'), where('visitDate', '>=', moment().subtract(7, 'days').toDate()));
                visitsHistoryQuery = applyTenantFilter(visitsHistoryQuery);


                // --- EJECUCIÓN ---
                const [
                    usersSnap, propsSnap, visitsTodaySnap, visitsActiveSnap,
                    sanctionsSnap, requestsSnap, logsSnap, historySnap
                ] = await Promise.all([
                    getDocs(usersQuery),
                    getDocs(propertiesQuery),
                    getDocs(visitsTodayQuery),
                    getDocs(visitsActiveQuery),
                    getDocs(sanctionsQuery),
                    getDocs(requestsQuery),
                    getDocs(logsQuery),
                    getDocs(visitsHistoryQuery)
                ]);

                // --- PROCESAMIENTO DE DATOS ---

                // 1. Estadísticas Generales
                const occupiedProps = propsSnap.docs.filter(d => d.data().owners && d.data().owners.length > 0).length;

                setStats({
                    totalColonos: usersSnap.size,
                    totalProperties: propsSnap.size,
                    occupiedProperties: occupiedProps,
                    visitsToday: visitsTodaySnap.size,
                    visitsActive: visitsActiveSnap.size,
                    pendingSanctions: sanctionsSnap.size,
                    pendingRequests: requestsSnap.size
                });

                setRecentLogs(logsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

                // 2. Procesamiento para Gráficos: Tipos de Visita (Del historial semanal)
                const visitTypesCount = {};
                const visitsByDay = {};

                historySnap.docs.forEach(doc => {
                    const data = doc.data();
                    // Tipos
                    const type = data.visitType || 'Otro';
                    visitTypesCount[type] = (visitTypesCount[type] || 0) + 1;

                    // Por Día
                    const day = moment(data.visitDate.toDate()).format('ddd DD');
                    visitsByDay[day] = (visitsByDay[day] || 0) + 1;
                });

                const pieData = Object.keys(visitTypesCount).map(key => ({ name: key, value: visitTypesCount[key] }));
                setVisitsByTypeData(pieData);

                const lineData = Object.keys(visitsByDay).map(key => ({ name: key, visitas: visitsByDay[key] }));
                // Ordenar cronológicamente si es necesario, aquí asumimos orden de inserción/lectura aprox o usamos sort de fechas
                setVisitsTimelineData(lineData);

                // 3. Estado de Propiedades
                setPropertyStatusData([
                    { name: 'Ocupadas', value: occupiedProps },
                    { name: 'Disponibles', value: propsSnap.size - occupiedProps }
                ]);


            } catch (error) {
                console.error("Error al cargar dashboard:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, [user]);

    if (loading) {
        return (
            <div className="p-8 space-y-4">
                <Skeleton className="h-12 w-1/3" />
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" />
                </div>
                <Skeleton className="h-96 w-full" />
            </div>
        );
    }

    return (
        <div className="space-y-8 p-6 bg-slate-50 min-h-screen">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-4xl font-bold tracking-tight text-[#05261A]">Dashboard Operativo</h1>
                    <p className="text-muted-foreground mt-1">
                        Vista general de {user.role === 'admin' ? 'todos los fraccionamientos' : 'tu fraccionamiento'}.
                    </p>
                </div>
                <div className="flex items-center space-x-2">
                    <Select defaultValue="today" onValueChange={setTimeRange}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Periodo" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="today">Hoy</SelectItem>
                            <SelectItem value="week">Esta Semana</SelectItem>
                            <SelectItem value="month">Este Mes</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button className="bg-[#05261A] text-[#E0F252] hover:bg-[#0a3d2b]">Descargar Reporte</Button>
                </div>
            </div>

            {/* --- TARJETAS DE KPIs --- */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    title="Visitas Activas (En Sitio)"
                    value={stats.visitsActive}
                    icon={Activity}
                    color="text-green-600"
                    trend="up"
                    description="Vehículos dentro ahora"
                />
                <StatCard
                    title="Visitas Programadas Hoy"
                    value={stats.visitsToday}
                    icon={CalendarCheck}
                    color="text-blue-600"
                    trend="neutral"
                    description="Esperadas en total"
                />
                <StatCard
                    title="Solicitudes Pendientes"
                    value={stats.pendingRequests}
                    icon={Mail}
                    color="text-yellow-600"
                    trend={stats.pendingRequests > 5 ? 'down' : 'up'}
                    description="Requieren atención"
                />
                <StatCard
                    title="Sanciones Activas"
                    value={stats.pendingSanctions}
                    icon={ShieldAlert}
                    color="text-red-600"
                    trend="down"
                    description="Incidencias sin resolver"
                />
            </div>

            {/* --- SECCIÓN DE GRÁFICOS Y DETALLES --- */}
            <Tabs defaultValue="overview" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="overview">Resumen General</TabsTrigger>
                    <TabsTrigger value="traffic">Tráfico y Accesos</TabsTrigger>
                    <TabsTrigger value="occupancy">Ocupación</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">

                        {/* Gráfico Principal: Tendencia de Visitas */}
                        <Card className="col-span-4">
                            <CardHeader>
                                <CardTitle>Flujo de Visitas (Últimos 7 días)</CardTitle>
                                <CardDescription>Comparativa diaria de ingresos registrados.</CardDescription>
                            </CardHeader>
                            <CardContent className="pl-2">
                                <div className="h-[300px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={visitsTimelineData}>
                                            <defs>
                                                <linearGradient id="colorVisitas" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#05261A" stopOpacity={0.8} />
                                                    <stop offset="95%" stopColor="#05261A" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                            <XAxis dataKey="name" axisLine={false} tickLine={false} />
                                            <YAxis axisLine={false} tickLine={false} />
                                            <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                                            <Area type="monotone" dataKey="visitas" stroke="#05261A" fillOpacity={1} fill="url(#colorVisitas)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Gráfico Secundario: Tipos de Visita */}
                        <Card className="col-span-3">
                            <CardHeader>
                                <CardTitle>Distribución por Tipo</CardTitle>
                                <CardDescription>Clasificación de los ingresos recientes.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="h-[300px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={visitsByTypeData}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={60}
                                                outerRadius={80}
                                                fill="#8884d8"
                                                paddingAngle={5}
                                                dataKey="value"
                                            >
                                                {visitsByTypeData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip />
                                            <Legend verticalAlign="bottom" height={36} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Tabla de Actividad Reciente */}
                    <Card className="col-span-4">
                        <CardHeader>
                            <CardTitle>Bitácora en Tiempo Real</CardTitle>
                            <CardDescription>Últimos 10 movimientos registrados en caseta.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                {recentLogs.map((log, index) => (
                                    <div key={log.id || index} className="flex items-center justify-between border-b pb-2 last:border-0">
                                        <div className="flex items-center gap-4">
                                            <div className={`p-2 rounded-full ${log.action === 'allowed' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                {log.action === 'allowed' ? <Car size={16} /> : <ShieldAlert size={16} />}
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-sm font-medium leading-none">{log.visitorName || 'Desconocido'}</p>
                                                <p className="text-xs text-muted-foreground">{log.propertyAddress || 'Sin dirección'}</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-medium">{moment(log.timestamp?.toDate()).format('LT')}</p>
                                            <p className="text-xs text-muted-foreground capitalize">{log.action === 'allowed' ? 'Entrada' : 'Rechazo'}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}