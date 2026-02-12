"use client";
import { browserLocalPersistence, browserSessionPersistence, setPersistence, signInWithEmailAndPassword } from 'firebase/auth';
import { Home, Loader2, Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState, useEffect } from 'react';
import { auth } from '@/app/utils/firebaseClient';
// 1. IMPORTAR useAuth PARA ESCUCHAR EL ESTADO REAL
import { useAuth } from '@/app/contexts/AuthContext';

// --- Importaciones de Shadcn UI ---
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export default function LoginPage() {
    // 2. OBTENER EL USUARIO DEL CONTEXTO
    const { user } = useAuth();
    const router = useRouter();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [rememberMe, setRememberMe] = useState(true);
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // 3. EFECTO DE REDIRECCIÓN AUTOMÁTICA
    // Este efecto espera pacientemente hasta que el AuthContext confirma que el usuario existe.
    // Solo entonces redirige. Esto soluciona el problema de "tener que dar click dos veces".
    useEffect(() => {
        if (user) {
            router.push('/dashboard');
        }
    }, [user, router]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            // Configurar persistencia
            const persistence = rememberMe ? browserLocalPersistence : browserSessionPersistence;
            await setPersistence(auth, persistence);

            // Intentar login
            await signInWithEmailAndPassword(auth, email, password);

            // 4. ¡IMPORTANTE! NO HACEMOS router.push AQUÍ.
            // Dejamos que el useEffect de arriba detecte el cambio de usuario y redirija.
            // Esto asegura que el perfil (rol, fraccionamientoId) esté cargado antes de entrar.

        } catch (err) {
            console.error("Login Error:", err.code);
            setLoading(false); // Solo quitamos el loading si falló

            if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
                setError('Credenciales inválidas. Verifica tu correo y contraseña.');
            } else if (err.code === 'auth/too-many-requests') {
                setError('Demasiados intentos fallidos. Intenta más tarde.');
            } else {
                setError('Ocurrió un error inesperado. Inténtalo de nuevo.');
            }
        }
        // Nota: Si el login es exitoso, NO ponemos setLoading(false) aquí,
        // para que el botón siga girando hasta que el useEffect redirija.
    };

    return (
        <div className="w-full lg:grid lg:min-h-screen lg:grid-cols-2">
            {/* Columna Izquierda - Formulario */}
            <div className="flex items-center justify-center py-12 bg-white">
                <div className="mx-auto grid w-[350px] gap-6">
                    <div className="grid gap-2 text-center">
                        <div className="flex justify-center mb-2">
                            <div className="p-3 bg-blue-50 rounded-full">
                                <Home className="h-8 w-8 text-blue-600" />
                            </div>
                        </div>
                        <h1 className="text-3xl font-bold">Panel de Administrador</h1>
                        <p className="text-balance text-muted-foreground">
                            Ingresa tus credenciales para acceder al sistema
                        </p>
                    </div>
                    <form onSubmit={handleLogin} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="email">Correo Electrónico</Label>
                            <Input
                                id="email"
                                type="email"
                                placeholder="admin@residencial.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>
                        <div className="grid gap-2 relative">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="password">Contraseña</Label>
                            </div>
                            <div className="relative">
                                <Input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    className="pr-10"
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="absolute top-0 right-0 h-full px-3 py-2 hover:bg-transparent"
                                    onClick={() => setShowPassword(prev => !prev)}
                                >
                                    {showPassword ? <EyeOff className="h-4 w-4 text-gray-400" /> : <Eye className="h-4 w-4 text-gray-400" />}
                                    <span className="sr-only">Toggle password visibility</span>
                                </Button>
                            </div>
                        </div>
                        <div className="flex items-center space-x-2">
                            <Checkbox
                                id="remember-me"
                                checked={rememberMe}
                                onCheckedChange={setRememberMe}
                            />
                            <label htmlFor="remember-me" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                                Recordarme en este dispositivo
                            </label>
                        </div>

                        {error && (
                            <div className="p-3 rounded-md bg-red-50 border border-red-200">
                                <p className="text-sm text-red-600 text-center font-medium">{error}</p>
                            </div>
                        )}

                        <Button type="submit" className="w-full bg-[#05261A] hover:bg-[#0a3d2b]" disabled={loading}>
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {loading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
                        </Button>
                    </form>
                </div>
            </div>

            {/* Columna Derecha - Imagen */}
            <div className="hidden bg-muted lg:block relative overflow-hidden">
                <div className="absolute inset-0 bg-[#05261A]/10 z-10"></div>
                <img
                    src="https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?q=80&w=2070&auto=format&fit=crop"
                    alt="Imagen de un residencial moderno"
                    className="h-full w-full object-cover"
                />
            </div>
        </div>
    );
}