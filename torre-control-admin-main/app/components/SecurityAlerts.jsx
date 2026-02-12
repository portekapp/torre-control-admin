'use client';
import { useState, useEffect } from 'react';
import { checkSecurityRules } from '@/lib/geofencing-dynamic';

export default function SecurityAlerts({ gpsData, securityRules, geofences }) {
    const [alerts, setAlerts] = useState([]);
    const [mutedAlerts, setMutedAlerts] = useState(new Set());

    useEffect(() => {
        if (gpsData && gpsData.latitude && gpsData.longitude && securityRules) {
            // Solo verificar si las funcionalidades están activadas
            if ((securityRules.enableGeofencing || securityRules.enableSpeedAlerts) !== false) {
                const newAlerts = checkSecurityRules(gpsData, securityRules, geofences);
                setAlerts(newAlerts);
            } else {
                setAlerts([]);
            }
        }
    }, [gpsData, securityRules, geofences]);

    const muteAlert = (alertIndex) => {
        setMutedAlerts(prev => new Set([...prev, alertIndex]));
    };

    const unmuteAll = () => {
        setMutedAlerts(new Set());
    };

    const getAlertIcon = (type) => {
        switch (type) {
            case 'speed': return '🚗';
            case 'speed_zone': return '📏';
            case 'geofence': return '🚫';
            default: return '⚠️';
        }
    };

    const getAlertColor = (severity) => {
        switch (severity) {
            case 'danger': return 'red';
            case 'warning': return 'yellow';
            case 'info': return 'blue';
            default: return 'blue';
        }
    };

    const activeAlerts = alerts.filter((_, index) => !mutedAlerts.has(index));

    if (!gpsData || activeAlerts.length === 0) {
        return null;
    }

    return (
        <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-gray-800">🚨 Alertas de Seguridad</h3>
                {activeAlerts.length > 0 && (
                    <button
                        onClick={unmuteAll}
                        className="text-sm text-blue-600 hover:text-blue-800"
                    >
                        Reactivar todas
                    </button>
                )}
            </div>

            <div className="space-y-3">
                {activeAlerts.map((alert, index) => (
                    <div
                        key={index}
                        className={`bg-${getAlertColor(alert.severity)}-50 border border-${getAlertColor(alert.severity)}-200 rounded-lg p-4 animate-pulse`}
                    >
                        <div className="flex items-start justify-between">
                            <div className="flex items-start space-x-3">
                                <span className="text-xl">{getAlertIcon(alert.type)}</span>
                                <div>
                                    <h4 className={`font-semibold text-${getAlertColor(alert.severity)}-800`}>
                                        {alert.message}
                                    </h4>
                                    {alert.value !== undefined && (
                                        <p className={`text-sm text-${getAlertColor(alert.severity)}-600 mt-1`}>
                                            Velocidad actual: <strong>{alert.value.toFixed(1)} km/h</strong>
                                            {alert.limit && ` • Límite: ${alert.limit} km/h`}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <button
                                onClick={() => muteAlert(alerts.indexOf(alert))}
                                className={`text-${getAlertColor(alert.severity)}-500 hover:text-${getAlertColor(alert.severity)}-700`}
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}