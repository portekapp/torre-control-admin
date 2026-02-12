// Configuración de reglas de seguridad
export const securityRules = {
    // Límites de velocidad por zona (km/h)
    speedLimits: {
        default: 20,    // Velocidad máxima por defecto
        residential: 15, // Zona residencial
        parking: 10,     // Estacionamiento
        school: 10       // Cerca de escuela
    },

    // Geocercas (polígonos o círculos)
    geofences: [
        {
            id: 'residential_area',
            name: 'Área Residencial Principal',
            type: 'polygon',
            coordinates: [
                [18.8170, -99.2285],
                [18.8175, -99.2278],
                [18.8165, -99.2272],
                [18.8158, -99.2280],
                [18.8170, -99.2285]
            ],
            allowed: true,
            maxSpeed: 15
        },
        {
            id: 'restricted_zone_b',
            name: 'Sección B - Restringida',
            type: 'polygon',
            coordinates: [
                [18.8180, -99.2290],
                [18.8185, -99.2282],
                [18.8178, -99.2275],
                [18.8170, -99.2280]
            ],
            allowed: false, // Zona prohibida
            maxSpeed: 0
        },
        {
            id: 'parking_zone',
            name: 'Área de Estacionamiento',
            type: 'circle',
            center: [18.8168, -99.2283],
            radius: 0.1, // km
            maxSpeed: 10
        }
    ]
};

// Verificar si un punto está dentro de un polígono
export function isPointInPolygon(point, polygon) {
    const [lat, lng] = point;
    let inside = false;

    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [latI, lngI] = polygon[i];
        const [latJ, lngJ] = polygon[j];

        const intersect = ((lngI > lng) !== (lngJ > lng)) &&
            (lat < (latJ - latI) * (lng - lngI) / (lngJ - lngI) + latI);

        if (intersect) inside = !inside;
    }

    return inside;
}

// Verificar si un punto está dentro de un círculo
export function isPointInCircle(point, center, radiusKm) {
    const R = 6371; // Radio de la Tierra en km
    const [lat1, lng1] = point;
    const [lat2, lng2] = center;

    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;

    return distance <= radiusKm;
}

// Verificar todas las reglas de seguridad
export function checkSecurityRules(gpsData) {
    const alerts = [];
    const currentPoint = [gpsData.latitude, gpsData.longitude];

    // Verificar velocidad
    const currentSpeed = gpsData.speed || 0;
    if (currentSpeed > securityRules.speedLimits.default) {
        alerts.push({
            type: 'speed',
            severity: 'warning',
            message: `Velocidad excedida: ${currentSpeed.toFixed(1)} km/h (Límite: ${securityRules.speedLimits.default} km/h)`,
            value: currentSpeed,
            limit: securityRules.speedLimits.default
        });
    }

    // Verificar geocercas
    securityRules.geofences.forEach(geofence => {
        let isInside = false;

        if (geofence.type === 'polygon') {
            isInside = isPointInPolygon(currentPoint, geofence.coordinates);
        } else if (geofence.type === 'circle') {
            isInside = isPointInCircle(currentPoint, geofence.center, geofence.radius);
        }

        if (isInside) {
            // Verificar si es zona prohibida
            if (geofence.allowed === false) {
                alerts.push({
                    type: 'geofence',
                    severity: 'danger',
                    message: `Zona restringida: ${geofence.name}`,
                    geofence: geofence
                });
            }

            // Verificar velocidad específica de la zona
            if (geofence.maxSpeed && currentSpeed > geofence.maxSpeed) {
                alerts.push({
                    type: 'speed_zone',
                    severity: 'warning',
                    message: `Velocidad excedida en ${geofence.name}: ${currentSpeed.toFixed(1)} km/h (Límite: ${geofence.maxSpeed} km/h)`,
                    value: currentSpeed,
                    limit: geofence.maxSpeed,
                    geofence: geofence
                });
            }
        }
    });

    return alerts;
}

// Calcular distancia entre dos puntos (km)
export function calculateDistance(point1, point2) {
    const [lat1, lng1] = point1;
    const [lat2, lng2] = point2;

    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}