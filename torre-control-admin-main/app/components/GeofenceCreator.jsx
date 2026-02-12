'use client';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix para iconos de Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

export default function GeofenceCreator({
    center = [18.8170, -99.2285],
    geofenceType = 'polygon',
    existingPolygon = [],
    existingCircle = null,
    onPolygonComplete,
    onCircleComplete,
    isEditing = false
}) {
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const polygonRef = useRef(null);
    const circleRef = useRef(null);
    const markersRef = useRef([]);

    useEffect(() => {
        if (!mapRef.current) return;

        // Inicializar mapa
        mapInstanceRef.current = L.map(mapRef.current).setView(center, 17);

        // Agregar capa de tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
        }).addTo(mapInstanceRef.current);

        // Dibujar elementos existentes (modo edición)
        if (isEditing) {
            if (geofenceType === 'polygon' && existingPolygon.length > 0) {
                const latLngs = existingPolygon.map(coord => [coord.lat, coord.lng]);
                polygonRef.current = L.polygon(latLngs, {
                    color: 'blue',
                    fillColor: '#3388ff',
                    fillOpacity: 0.2
                }).addTo(mapInstanceRef.current);

                // Agregar marcadores para edición
                existingPolygon.forEach(coord => {
                    const marker = L.marker([coord.lat, coord.lng], { draggable: true })
                        .addTo(mapInstanceRef.current)
                        .on('dragend', handleMarkerDrag);
                    markersRef.current.push(marker);
                });
            } else if (geofenceType === 'circle' && existingCircle) {
                circleRef.current = L.circle(
                    [existingCircle.center.lat, existingCircle.center.lng],
                    {
                        radius: existingCircle.radius * 1000,
                        color: 'blue',
                        fillColor: '#3388ff',
                        fillOpacity: 0.2
                    }
                ).addTo(mapInstanceRef.current);

                // Marcador central editable
                const centerMarker = L.marker(
                    [existingCircle.center.lat, existingCircle.center.lng],
                    { draggable: true }
                ).addTo(mapInstanceRef.current)
                    .on('dragend', (e) => {
                        const newCenter = e.target.getLatLng();
                        if (circleRef.current) {
                            circleRef.current.setLatLng(newCenter);
                        }
                        if (onCircleComplete) {
                            onCircleComplete(
                                { lat: newCenter.lat, lng: newCenter.lng },
                                circleRef.current.getRadius() / 1000
                            );
                        }
                    });
                markersRef.current.push(centerMarker);
            }
        }

        // Modo CREACIÓN (no edición)
        if (!isEditing) {
            if (geofenceType === 'polygon') {
                setupPolygonCreation();
            } else if (geofenceType === 'circle') {
                setupCircleCreation();
            }
        }

        // Cleanup
        return () => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
            }
        };
    }, [geofenceType, isEditing]);

    const setupPolygonCreation = () => {
        const handleMapClick = (e) => {
            const { lat, lng } = e.latlng;

            // Agregar marcador
            const marker = L.marker([lat, lng], { draggable: true })
                .addTo(mapInstanceRef.current)
                .on('dragend', handleMarkerDrag);

            markersRef.current.push(marker);
            updatePolygon();
        };

        mapInstanceRef.current.on('click', handleMapClick);
    };

    const setupCircleCreation = () => {
        let circleCenter = null;

        const handleMapClick = (e) => {
            const { lat, lng } = e.latlng;

            if (!circleCenter) {
                // Primer clic: establecer centro
                circleCenter = { lat, lng };

                clearMarkers();

                // Agregar marcador central
                const centerMarker = L.marker([lat, lng], {
                    draggable: true
                }).addTo(mapInstanceRef.current)
                    .on('dragend', (e) => {
                        const newCenter = e.target.getLatLng();
                        circleCenter = { lat: newCenter.lat, lng: newCenter.lng };
                        if (circleRef.current) {
                            circleRef.current.setLatLng(newCenter);
                        }
                        if (onCircleComplete) {
                            onCircleComplete(circleCenter, circleRef.current.getRadius() / 1000);
                        }
                    });

                markersRef.current.push(centerMarker);

                // Crear círculo inicial
                circleRef.current = L.circle([lat, lng], {
                    radius: 50, // 50 metros inicial
                    color: 'blue',
                    fillColor: '#3388ff',
                    fillOpacity: 0.2
                }).addTo(mapInstanceRef.current);

            } else {
                // Segundo clic: establecer radio
                const radius = calculateDistance(circleCenter.lat, circleCenter.lng, lat, lng);

                if (circleRef.current) {
                    circleRef.current.setRadius(radius);
                }

                // Notificar completado
                if (onCircleComplete) {
                    onCircleComplete(circleCenter, radius / 1000);
                }
            }
        };

        mapInstanceRef.current.on('click', handleMapClick);
    };

    const clearMarkers = () => {
        markersRef.current.forEach(marker => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.removeLayer(marker);
            }
        });
        markersRef.current = [];

        if (polygonRef.current && mapInstanceRef.current) {
            mapInstanceRef.current.removeLayer(polygonRef.current);
            polygonRef.current = null;
        }

        if (circleRef.current && mapInstanceRef.current) {
            mapInstanceRef.current.removeLayer(circleRef.current);
            circleRef.current = null;
        }
    };

    const updatePolygon = () => {
        // Limpiar polígono anterior
        if (polygonRef.current && mapInstanceRef.current) {
            mapInstanceRef.current.removeLayer(polygonRef.current);
        }

        // Crear nuevo polígono si hay suficientes puntos
        if (markersRef.current.length >= 3) {
            const latLngs = markersRef.current.map(marker => marker.getLatLng());
            polygonRef.current = L.polygon(latLngs, {
                color: 'blue',
                fillColor: '#3388ff',
                fillOpacity: 0.2
            }).addTo(mapInstanceRef.current);

            // Notificar coordenadas
            if (onPolygonComplete) {
                const coordinates = latLngs.map(latlng => ({
                    lat: latlng.lat,
                    lng: latlng.lng
                }));
                onPolygonComplete(coordinates);
            }
        } else if (markersRef.current.length > 0) {
            // Mostrar línea temporal
            const latLngs = markersRef.current.map(marker => marker.getLatLng());
            if (polygonRef.current && mapInstanceRef.current) {
                mapInstanceRef.current.removeLayer(polygonRef.current);
            }
            polygonRef.current = L.polyline(latLngs, { color: 'red', dashArray: '5, 10' }).addTo(mapInstanceRef.current);
        }
    };

    const handleMarkerDrag = () => {
        updatePolygon();
    };

    const calculateDistance = (lat1, lng1, lat2, lng2) => {
        const R = 6371e3;
        const φ1 = lat1 * Math.PI / 180;
        const φ2 = lat2 * Math.PI / 180;
        const Δφ = (lat2 - lat1) * Math.PI / 180;
        const Δλ = (lng2 - lng1) * Math.PI / 180;

        const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return R * c;
    };

    return (
        <div>
            <div className="mb-2 text-sm text-gray-600">
                {!isEditing && (
                    <>
                        {geofenceType === 'polygon'
                            ? '🗺️ Haz clic en el mapa para crear puntos del polígono (mínimo 3 puntos)'
                            : '🎯 Haz clic para el centro, luego clic para el radio'}
                        <button
                            type="button"
                            onClick={clearMarkers}
                            className="ml-4 text-red-600 hover:text-red-800 text-xs border border-red-300 px-2 py-1 rounded"
                        >
                            🗑️ Limpiar todo
                        </button>
                    </>
                )}
                {isEditing && (
                    <span>✏️ Modo edición - Arrastra los puntos para ajustar</span>
                )}
            </div>
            <div ref={mapRef} style={{ height: '400px', width: '100%', borderRadius: '8px' }} />
        </div>
    );
}