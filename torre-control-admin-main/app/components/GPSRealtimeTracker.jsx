'use client';
import { useEffect, useRef, useState } from 'react';
import { ref, onValue, off } from 'firebase/database';
import { realtimeDb } from '@/lib/firebase-realtime';
import {
    subscribeToSecurityRules,
    subscribeToGeofences,
    checkSecurityRules,
    cleanupListeners
} from '@/lib/geofencing-dynamic';
import SecurityAlerts from './SecurityAlerts';
import GeofenceViewer from './GeofenceViewer';

export default function GPSRealtimeTracker() {
    const [gpsData, setGpsData] = useState(null);
    const [securityRules, setSecurityRules] = useState(null);
    const [geofences, setGeofences] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const gpsRef = ref(realtimeDb, 'devices/tbeam_001');

        const handleGPSData = (snapshot) => {
            const data = snapshot.val();
            if (data) {
                setGpsData(data);
                setLoading(false);
                setError(null);
            } else {
                setError('No hay datos del GPS');
                setLoading(false);
            }
        };

        const handleError = (error) => {
            console.error('Error Firebase:', error);
            setError('Error conectando a Firebase');
            setLoading(false);
        };

        const unsubscribeRules = subscribeToSecurityRules((rules) => {
            setSecurityRules(rules);
        });

        const unsubscribeGeofences = subscribeToGeofences((geofencesData) => {
            setGeofences(geofencesData);
        });

        onValue(gpsRef, handleGPSData, handleError);

        return () => {
            off(gpsRef, 'value', handleGPSData);
            cleanupListeners();
            unsubscribeRules();
            unsubscribeGeofences();
        };
    }, []);

    const formatCoordinate = (coord) => {
        return coord ? coord.toFixed(6) : 'N/A';
    };

    const kmhToMs = (kmh) => {
        return (kmh / 3.6).toFixed(2);
    };

    const getCurrentSpeedLimit = () => {
        if (!gpsData || !geofences.length) return securityRules?.maxSpeed || 20;
        const currentPoint = [gpsData.latitude, gpsData.longitude];

        for (const geofence of geofences) {
            if (!geofence.active) continue;

            let isInside = false;
            if (geofence.type === 'polygon') {
                const { isPointInPolygon } = require('@/lib/geofencing-dynamic');
                isInside = isPointInPolygon(currentPoint, geofence.coordinates);
            } else if (geofence.type === 'circle') {
                const { isPointInCircle } = require('@/lib/geofencing-dynamic');
                isInside = isPointInCircle(currentPoint, geofence.center, geofence.radius);
            }

            if (isInside && geofence.maxSpeed) {
                return geofence.maxSpeed;
            }
        }
        return securityRules?.maxSpeed || 20;
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center p-8">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                <span className="ml-3 text-gray-600">Cargando datos GPS...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-center">
                    <div className="text-red-500">⚠️</div>
                    <div className="ml-3">
                        <h3 className="text-red-800 font-medium">Error</h3>
                        <p className="text-red-600 text-sm">{error}</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!gpsData) {
        return (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-center">
                    <div className="text-yellow-500">📡</div>
                    <div className="ml-3">
                        <h3 className="text-yellow-800 font-medium">Esperando datos</h3>
                        <p className="text-yellow-600 text-sm">El GPS no está enviando datos</p>
                    </div>
                </div>
            </div>
        );
    }

    const currentSpeedLimit = getCurrentSpeedLimit();
    const currentSpeed = gpsData.speed || 0;
    const isSpeedExceeded = currentSpeed > currentSpeedLimit;

    return (
        <div className="space-y-6">
            <SecurityAlerts
                gpsData={gpsData}
                securityRules={securityRules}
                geofences={geofences}
            />

            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
                <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6 text-white">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-2xl font-bold">🚀 GPS en Tiempo Real</h1>
                            <p className="text-blue-100">Sistema de Seguridad Residencial</p>
                        </div>
                        <div className="text-right">
                            <div className="flex items-center justify-end space-x-2">
                                <div className={`w-3 h-3 rounded-full ${gpsData.satellites >= 4 ? 'bg-green-400' : 'bg-yellow-400'} animate-pulse`}></div>
                                <span className="text-sm">
                                    {gpsData.satellites >= 4 ? 'FIX ACTIVO' : 'BUSCANDO'}
                                </span>
                            </div>
                            <p className="text-sm text-blue-100 mt-1">
                                Última actualización: {gpsData.timestamp || 'N/A'}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="p-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="bg-gray-50 rounded-lg p-4">
                                    <div className="flex items-center mb-2">
                                        <span className="text-2xl">📍</span>
                                        <h3 className="ml-2 font-semibold text-gray-800">Posición</h3>
                                    </div>
                                    <div className="space-y-1 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Latitud:</span>
                                            <span className="font-mono">{formatCoordinate(gpsData.latitude)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Longitud:</span>
                                            <span className="font-mono">{formatCoordinate(gpsData.longitude)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Altitud:</span>
                                            <span className="font-mono">{gpsData.altitude ? `${gpsData.altitude.toFixed(1)} m` : 'N/A'}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-gray-50 rounded-lg p-4">
                                    <div className="flex items-center mb-2">
                                        <span className="text-2xl">🚀</span>
                                        <h3 className="ml-2 font-semibold text-gray-800">Movimiento</h3>
                                    </div>
                                    <div className="space-y-1 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Velocidad:</span>
                                            <span className={`font-mono ${isSpeedExceeded ? 'text-red-600 font-bold' : 'text-gray-800'}`}>
                                                {gpsData.speed ? `${gpsData.speed.toFixed(1)} km/h` : '0 km/h'}
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Límite actual:</span>
                                            <span className="font-mono text-blue-600">
                                                {currentSpeedLimit} km/h
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Dirección:</span>
                                            <span className="font-mono">
                                                {gpsData.course ? `${gpsData.course.toFixed(1)}°` : 'N/A'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <GeofenceViewer
                                gpsData={gpsData}
                                geofences={geofences}
                                securityRules={securityRules}
                            />
                        </div>

                        <div className="space-y-6">
                            <div className="bg-gray-50 rounded-lg p-4">
                                <div className="flex items-center mb-2">
                                    <span className="text-2xl">🛰️</span>
                                    <h3 className="ml-2 font-semibold text-gray-800">Estado del Sistema</h3>
                                </div>
                                <div className="space-y-3 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Satélites:</span>
                                        <span className={`font-mono ${gpsData.satellites >= 4 ? 'text-green-600' : 'text-yellow-600'}`}>
                                            {gpsData.satellites || 0}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Precisión (HDOP):</span>
                                        <span className={`font-mono ${gpsData.hdop < 2 ? 'text-green-600' :
                                            gpsData.hdop < 4 ? 'text-yellow-600' : 'text-red-600'
                                            }`}>
                                            {gpsData.hdop ? gpsData.hdop.toFixed(2) : 'N/A'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Estado GPS:</span>
                                        <span className={`font-semibold ${gpsData.satellites >= 4 ? 'text-green-600' : 'text-yellow-600'
                                            }`}>
                                            {gpsData.satellites >= 4 ? 'FIX 3D' : 'BUSCANDO'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                                <div className="flex items-center mb-2">
                                    <span className="text-xl">⚙️</span>
                                    <h3 className="ml-2 font-semibold text-green-800">Configuración Activa</h3>
                                </div>
                                <div className="text-sm space-y-2">
                                    <div className="flex justify-between">
                                        <span className="text-green-700">Velocidad máxima:</span>
                                        <span className="font-mono">{securityRules?.maxSpeed || 20} km/h</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-green-700">Geocercas activas:</span>
                                        <span className="font-mono">
                                            {geofences.filter(g => g.active).length}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-green-700">Geofencing:</span>
                                        <span className="font-mono">
                                            {securityRules?.enableGeofencing ? '✅ Activado' : '❌ Desactivado'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-green-700">Alertas velocidad:</span>
                                        <span className="font-mono">
                                            {securityRules?.enableSpeedAlerts ? '✅ Activado' : '❌ Desactivado'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                                <div className="flex items-center mb-2">
                                    <span className="text-xl">📡</span>
                                    <h3 className="ml-2 font-semibold text-blue-800">Conexión</h3>
                                </div>
                                <div className="text-sm">
                                    <div className="flex justify-between mb-2">
                                        <span className="text-blue-700">Señal WiFi:</span>
                                        <span className={`font-mono ${gpsData.wifi_rssi > -60 ? 'text-green-600' :
                                            gpsData.wifi_rssi > -70 ? 'text-yellow-600' : 'text-red-600'
                                            }`}>
                                            {gpsData.wifi_rssi || 0} dBm
                                        </span>
                                    </div>
                                    <div className="w-full bg-blue-200 rounded-full h-2">
                                        <div
                                            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                                            style={{
                                                width: `${Math.max(0, Math.min(100, ((gpsData.wifi_rssi + 100) / 70) * 100))}%`
                                            }}
                                        ></div>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white rounded-lg border border-gray-300 p-4">
                                <h3 className="font-semibold text-gray-800 mb-2">📍 Ubicación Exacta</h3>
                                <p className="text-sm text-gray-600 mb-3">
                                    {formatCoordinate(gpsData.latitude)}, {formatCoordinate(gpsData.longitude)}
                                </p>
                                <a
                                    href={`https://maps.google.com/?q=${gpsData.latitude},${gpsData.longitude}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                                >
                                    <span>🗺️ Ver en Google Maps</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}