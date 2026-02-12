'use client';
import { useEffect, useRef, useMemo } from 'react';
import dynamic from 'next/dynamic';

export default function GeofenceViewer({ gpsData, geofences = [], securityRules, className = '' }) {

    const DynamicMap = useMemo(() => dynamic(
        () => import('./DynamicMap'), // Asume que DynamicMap.jsx está en la misma carpeta
        {
            ssr: false,
            loading: () => (
                <div className="w-full h-80 flex items-center justify-center bg-gray-100 rounded">
                    <p className="text-gray-500">Cargando mapa...</p>
                </div>
            )
        }
    ), []);

    const mapCenter = [18.82, -99.23];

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
                <DynamicMap
                    gpsData={gpsData}
                    geofences={geofences}
                    mapCenter={mapCenter}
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
        </div>
    );
}