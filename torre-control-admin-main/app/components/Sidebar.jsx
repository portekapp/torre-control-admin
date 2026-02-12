"use client";
import { useAuth } from '@/app/contexts/AuthContext';
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import {
    LayoutDashboard, Users, Building, Calendar, ShieldAlert,
    Bell, Mail, Settings, LogOut, Home, BookCopy, HardHat, ClipboardList, Map,
    Shapes
} from 'lucide-react';

export default function Sidebar() {
    const { user, logout } = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    const handleLogout = async () => {
        await logout();
        router.push('/login');
    };

    // Definir items base
    let navItems = [
        { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        // La opción de Fraccionamientos es condicional
        { href: '/usuarios', label: 'Usuarios', icon: Users },
        { href: '/propiedades', label: 'Propiedades', icon: Building },
        { href: '/libreAcceso', label: 'Acceso Libre', icon: HardHat },
        { href: '/bitacora', label: 'Bitácora', icon: ClipboardList },
        { href: '/amenidades', label: 'Amenidades', icon: Calendar },
        { href: '/morosos', label: 'Sanciones', icon: ShieldAlert },
        { href: '/reglamento', label: 'Reglamento', icon: BookCopy },
        { href: '/avisos', label: 'Avisos', icon: Bell },
        { href: '/gps-tracker', label: 'Monitoreo GPS', icon: Map },
        { href: '/security-admin', label: 'Geocercas y Reglas', icon: Shapes },
        { href: '/buzon', label: 'Buzón', icon: Mail },
        { href: '/parametros', label: 'Configuración', icon: Settings }, // Unificamos parámetros/config
    ];

    // LÓGICA DE PERMISOS DE MENÚ
    if (user?.role === 'admin') {
        console.log("es admin");
        // El Super Admin ve la gestión de Fraccionamientos
        // Lo insertamos en la posición 1 (después de Dashboard)
        navItems.splice(1, 0, { href: '/fraccionamientos', label: 'Fraccionamientos', icon: Map });
    }

    // Título dinámico
    const appTitle = user?.role === 'admin' ? 'Super Admin' : (user?.fraccionamientoName || 'Admin Residencial');

    return (
        <aside className="hidden lg:flex w-64 flex-col border-r bg-gray-50 h-screen sticky top-0" >
            <div className="flex h-16 items-center gap-2 border-b px-6 bg-white" >
                <Home className="h-6 w-6 text-[#05261A]" />
                <h2 className="text-lg font-bold text-[#05261A] truncate" > {appTitle} </h2>
            </div>

            < nav className="flex-1 overflow-y-auto py-4" >
                <div className="grid items-start px-4 text-sm font-medium gap-1" >
                    {
                        navItems.map(item => {
                            const Icon = item.icon;
                            const isActive = pathname === item.href;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`flex items-center gap-3 rounded-lg px-3 py-2 transition-all ${isActive
                                        ? 'bg-[#05261A] text-[#E0F252]'
                                        : 'text-gray-500 hover:bg-gray-200 hover:text-gray-900'
                                        }`
                                    }
                                >
                                    <Icon className={`h-4 w-4 ${isActive ? 'text-[#E0F252]' : ''}`} />
                                    {item.label}
                                </Link>
                            );
                        })}
                </div>
            </nav>

            < div className="mt-auto border-t p-4 bg-white" >
                <DropdownMenu>
                    <DropdownMenuTrigger asChild >
                        <Button variant="ghost" className="flex w-full items-center justify-start gap-2 h-auto py-2" >
                            <Avatar className="h-8 w-8" >
                                <AvatarFallback className="bg-[#05261A] text-[#E0F252]" >
                                    {user?.name?.substring(0, 2).toUpperCase() || 'AD'}
                                </AvatarFallback>
                            </Avatar>
                            < div className="flex flex-col items-start overflow-hidden w-full" >
                                <span className="text-sm font-medium truncate w-full" > {user?.name || 'Usuario'}</span>
                                < span className="text-xs text-gray-500 truncate w-full" > {user?.email} </span>
                            </div>
                        </Button>
                    </DropdownMenuTrigger>
                    < DropdownMenuContent align="end" className="w-56" >
                        <DropdownMenuLabel>Mi Cuenta </DropdownMenuLabel>
                        < DropdownMenuSeparator />
                        <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:bg-red-50 focus:text-red-600 cursor-pointer" >
                            <LogOut className="mr-2 h-4 w-4" />
                            <span>Cerrar Sesión </span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </aside>
    );
}