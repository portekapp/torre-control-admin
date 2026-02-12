// app/page.jsx
"use client"; // Muy importante: necesitamos hooks, por lo que debe ser un componente de cliente.

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './contexts/AuthContext'; 

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Solo redirigir cuando la carga inicial de autenticación haya terminado
    if (!loading) {
      if (user) {
        // Si hay un usuario, lo mandamos al dashboard
        router.replace('/dashboard');
      } else {
        // Si no hay usuario, lo mandamos al login
        router.replace('/login');
      }
    }
  }, [user, loading, router]);

  // Muestra un mensaje de carga mientras se verifica el estado de autenticación
  // Esto evita un "parpadeo" de la pantalla
  return (
    <div className="flex items-center justify-center h-screen">
      <p>Cargando...</p>
    </div>
  );
}