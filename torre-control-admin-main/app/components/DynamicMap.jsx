'use client';
import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, Polygon, Circle, Marker, Popup, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

// --- INICIO DEL PARCHE DEFINITIVO (URLs Públicas) ---
// Usamos URLs de un CDN para evitar todos los conflictos de Webpack.
const leafletIcon = L.icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});
// --- FIN DEL PARCHE ---

// --- NUEVO COMPONENTE PARA ACTUALIZAR EL MAPA ---
// Este componente escucha los cambios en 'gpsData' y mueve el mapa.
function MapUpdater({ gpsData }) {
    const map = useMap();
    const markerRef = useRef(null);

    useEffect(() => {
        if (gpsData && gpsData.latitude && gpsData.longitude) {
            const newPosition = [gpsData.latitude, gpsData.longitude];

            // Mover la vista del mapa suavemente
            map.flyTo(newPosition, map.getZoom());

            // Mover el marcador
            if (markerRef.current) {
                markerRef.current.setLatLng(newPosition);
            }
        }
    }, [gpsData, map]);

    // Renderizamos el marcador aquí, dentro del contexto del mapa
    if (!gpsData || !gpsData.latitude || !gpsData.longitude) {
        return null;
    }

    return (
        <Marker
            ref={markerRef}
            position={[gpsData.latitude, gpsData.longitude]}
            icon={leafletIcon}
        >
            <Popup>Posición Actual</Popup>
        </Marker>
    );
}

export default function DynamicMap({ gpsData, geofences, mapCenter }) {

    const getPathOptions = (geofence) => {
        const color = geofence.access === 'restricted' ? '#ef4444' : '#10b981';
        return {
            color: color,
            fillColor: color,
            fillOpacity: 0.2,
            weight: 3,
        };
    };

    return (
        <MapContainer
            center={mapCenter}
            zoom={15}
            className="w-full h-80 border border-gray-200 rounded"
            style={{ zIndex: 0 }}
        >
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {geofences.filter(g => g.active).map(geofence => (
                <React.Fragment key={geofence.id}>
                    {geofence.type === 'polygon' && geofence.coordinates && geofence.coordinates.length >= 3 && (
                        <Polygon
                            pathOptions={getPathOptions(geofence)}
                            positions={geofence.coordinates.map(coord => [coord.lat, coord.lng])}
                        >
                            <Tooltip>{geofence.name}</Tooltip>
                        </Polygon>
                    )}

                    {geofence.type === 'circle' && geofence.center && (
                        <Circle
                            pathOptions={getPathOptions(geofence)}
                            center={[geofence.center.lat, geofence.center.lng]}
                            radius={geofence.radius}
                        >
                            <Tooltip>{geofence.name}</Tooltip>
                        </Circle>
                    )}
                </React.Fragment>
            ))}

            {/* --- COMPONENTE ACTUALIZADOR EN TIEMPO REAL --- */}
            {/* Este componente ahora maneja el marcador y el centrado del mapa */}
            <MapUpdater gpsData={gpsData} />

        </MapContainer>
    );
}