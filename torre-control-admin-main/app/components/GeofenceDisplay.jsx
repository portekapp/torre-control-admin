'use client';
import { useEffect, useRef } from 'react';

export default function GeofenceDisplay({ gpsData, geofences = [], securityRules, className = '' }) {
    const mapRef = useRef(null);

    const drawGeofences = () => {
        if (!mapRef.current) return;

        const canvas = mapRef.current;
        const ctx = canvas.getContext('2d');

        // Limpiar canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Escalas aproximadas - AJUSTA ESTOS VALORES según tu ubicación
        const scale = 100000;
        const offsetLng = -99.23; // Ajusta según tu longitud
        const offsetLat = 18.82;  // Ajusta según tu latitud

        console.log('🎨 Dibujando geocercas:', geofences);

        // Dibujar geocercas activas
        geofences.filter(g => g.active).forEach(geofence => {
            console.log('📐 Procesando geocerca:', geofence.name, geofence.type);

            if (geofence.type === 'polygon' && geofence.coordinates && geofence.coordinates.length >= 3) {
                console.log('🔷 Dibujando polígono con puntos:', geofence.coordinates);

                ctx.beginPath();
                ctx.strokeStyle = geofence.access === 'restricted' ? '#ef4444' : '#10b981';
                ctx.fillStyle = geofence.access === 'restricted' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)';
                ctx.lineWidth = 3;

                // Usar objetos {lat, lng}
                geofence.coordinates.forEach((coord, index) => {
                    if (!coord || !coord.lat || !coord.lng) {
                        console.warn('❌ Coordenada inválida:', coord);
                        return;
                    }

                    const lat = coord.lat;
                    const lng = coord.lng;
                    const x = (lng - offsetLng) * scale;
                    const y = (offsetLat - lat) * scale;

                    console.log(`📍 Punto ${index}:`, { lat, lng, x, y });

                    if (index === 0) {
                        ctx.moveTo(x, y);
                    } else {
                        ctx.lineTo(x, y);
                    }
                });

                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                // Etiqueta
                if (geofence.coordinates[0]) {
                    const center = geofence.coordinates[0];
                    ctx.fillStyle = geofence.access === 'restricted' ? '#ef4444' : '#10b981';
                    ctx.font = 'bold 14px Arial';
                    ctx.fillText(geofence.name, (center.lng - offsetLng) * scale, (offsetLat - center.lat) * scale - 15);
                }

            } else if (geofence.type === 'circle' && geofence.center) {
                console.log('🔵 Dibujando círculo:', geofence.center, 'radio:', geofence.radius);

                // Dibujar círculo
                const centerX = (geofence.center.lng - offsetLng) * scale;
                const centerY = (offsetLat - geofence.center.lat) * scale;
                const radiusPixels = geofence.radius * scale * 100; // Ajustar escala para radio

                ctx.beginPath();
                ctx.arc(centerX, centerY, radiusPixels, 0, 2 * Math.PI);
                ctx.strokeStyle = geofence.access === 'restricted' ? '#ef4444' : '#10b981';
                ctx.fillStyle = geofence.access === 'restricted' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)';
                ctx.lineWidth = 3;
                ctx.fill();
                ctx.stroke();

                // Etiqueta
                ctx.fillStyle = geofence.access === 'restricted' ? '#ef4444' : '#10b981';
                ctx.font = 'bold 14px Arial';
                ctx.fillText(geofence.name, centerX, centerY - radiusPixels - 15);
            } else {
                console.warn('❌ Geocerca inválida:', geofence);
            }
        });

        // Dibujar posición actual
        if (gpsData && gpsData.latitude && gpsData.longitude) {
            console.log('📍 Dibujando posición GPS:', gpsData.latitude, gpsData.longitude);

            const x = (gpsData.longitude - offsetLng) * scale;
            const y = (offsetLat - gpsData.latitude) * scale;

            // Círculo exterior (azul)
            ctx.beginPath();
            ctx.arc(x, y, 12, 0, 2 * Math.PI);
            ctx.fillStyle = '#3b82f6';
            ctx.fill();

            // Círculo interior (blanco)
            ctx.beginPath();
            ctx.arc(x, y, 6, 0, 2 * Math.PI);
            ctx.fillStyle = '#ffffff';
            ctx.fill();

            // Borde
            ctx.beginPath();
            ctx.arc(x, y, 12, 0, 2 * Math.PI);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.stroke();

            console.log('🎯 Posición dibujada en:', { x, y });
        } else {
            console.warn('❌ No hay datos GPS para dibujar');
        }
    };

    useEffect(() => {
        drawGeofences();
    }, [gpsData, geofences]);

    return (
        <div className={`bg-white rounded-lg border border-gray-300 p-4 ${className}`}>
            <div className="flex items-center mb-4">
                <span className="text-xl">🗺️</span>
                <h3 className="ml-2 font-semibold text-gray-800">Mapa de Geocercas</h3>
                <span className="ml-2 text-sm text-gray-500">
                    ({geofences.filter(g => g.active).length} activas)
                </span>
            </div>

            <div className="relative">
                <canvas
                    ref={mapRef}
                    width={800}  // Aumenté el tamaño para mejor visualización
                    height={500}
                    className="w-full h-80 border border-gray-200 rounded bg-gray-50"
                />

                <div className="mt-3 grid grid-cols-2 gap-4 text-xs">
                    <div className="flex items-center">
                        <div className="w-3 h-3 bg-green-500 rounded mr-2"></div>
                        <span>Zona permitida</span>
                    </div>
                    <div className="flex items-center">
                        <div className="w-3 h-3 bg-red-500 rounded mr-2"></div>
                        <span>Zona restringida</span>
                    </div>
                    <div className="flex items-center">
                        <div className="w-3 h-3 bg-blue-500 rounded mr-2"></div>
                        <span>Posición actual</span>
                    </div>
                </div>
            </div>

            <div className="mt-4 p-3 bg-blue-50 rounded border border-blue-200">
                <h4 className="font-semibold text-blue-800 mb-2">Configuración Activa:</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>• Velocidad global: <strong>{securityRules?.maxSpeed || 20} km/h</strong></div>
                    <div>• Geocercas: <strong>{geofences.filter(g => g.active).length} activas</strong></div>
                    <div>• Geofencing: <strong>{securityRules?.enableGeofencing ? '✅' : '❌'}</strong></div>
                    <div>• Alertas: <strong>{securityRules?.enableSpeedAlerts ? '✅' : '❌'}</strong></div>
                </div>
            </div>

            {/* Panel de Debug Mejorado */}
            <div className="mt-3 p-3 bg-gray-100 rounded border border-gray-300 text-xs">
                <h5 className="font-semibold mb-2">🔍 Información de Debug:</h5>
                <div className="grid grid-cols-2 gap-2">
                    <div><strong>Geocercas cargadas:</strong> {geofences.length}</div>
                    <div><strong>Geocercas activas:</strong> {geofences.filter(g => g.active).length}</div>
                    <div><strong>Datos GPS:</strong> {gpsData ? '✅' : '❌'}</div>
                    <div><strong>Reglas:</strong> {securityRules ? '✅' : '❌'}</div>
                </div>
                {geofences.map((g, i) => (
                    <div key={i} className="mt-1 p-1 bg-white rounded border">
                        <strong>{g.name}</strong> - {g.type} - {g.access} - {g.coordinates?.length || 0} puntos
                    </div>
                ))}
            </div>
        </div>
    );
}