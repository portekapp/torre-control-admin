// app/index.js
import { Redirect, useGlobalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

export default function StartPage() {
  // Redirige al layout de la app, que decidirá si mostrar el login o el contenido


  // --- 2. CAMBIO DE HOOK ---
  const params = useGlobalSearchParams();
    const [code, setCode] = useState('');

  // 3. useEffect ahora funcionará como se espera
  useEffect(() => {
    console.log("Parámetros globales recibidos:", params); // Para depurar
    if (params.code) {
      console.log("Código encontrado en los parámetros:", params.code);
      setCode(params.code);
    } else {
      console.log("No se encontró el parámetro 'code' en la URL.");
    }
  }, [params.code]);
  console.log("APP / INDEX.JS");
  return <Redirect href="/(app)"  />;
}