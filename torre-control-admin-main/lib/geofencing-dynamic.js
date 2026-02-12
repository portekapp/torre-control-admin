import { db } from '@/app/utils/firebaseClient';
import {
    collection,
    doc,
    getDocs,
    getDoc,
    onSnapshot,
    query,
    where
} from 'firebase/firestore';

// Cache para reglas y geocercas
let cachedRules = null;
let cachedGeofences = null;
let listeners = [];

// Escuchar cambios en tiempo real de las reglas
export function subscribeToSecurityRules(callback) {
    const rulesRef = doc(db, 'security_config', 'rules');
    const unsubscribe = onSnapshot(rulesRef, (doc) => {
        if (doc.exists()) {
            cachedRules = doc.data();
            callback(cachedRules);
        }
    });

    listeners.push(unsubscribe);
    return unsubscribe;
}

// Escuchar cambios en tiempo real de las geocercas
export function subscribeToGeofences(callback) {
    const geofencesRef = collection(db, 'geofences');
    const q = query(geofencesRef, where('active', '==', true));

    const unsubscribe = onSnapshot(q, (snapshot) => {
        const geofences = [];
        snapshot.forEach(doc => {
            geofences.push({ id: doc.id, ...doc.data() });
        });
        cachedGeofences = geofences;
        callback(geofences);
    });

    listeners.push(unsubscribe);
    return unsubscribe;
}

// Cargar configuración inicial
export async function loadSecurityConfig() {
    try {
        // Cargar reglas
        const rulesDoc = await getDoc(doc(db, 'security_config', 'rules'));
        if (rulesDoc.exists()) {
            cachedRules = rulesDoc.data();
        }

        // Cargar geocercas activas
        const geofencesQuery = query(
            collection(db, 'geofences'),
            where('active', '==', true)
        );
        const geofencesSnapshot = await getDocs(geofencesQuery);
        cachedGeofences = [];
        geofencesSnapshot.forEach(doc => {
            cachedGeofences.push({ id: doc.id, ...doc.data() });
        });

        return { rules: cachedRules, geofences: cachedGeofences };
    } catch (error) {
        console.error('Error loading security config:', error);
        return { rules: null, geofences: [] };
    }
}

// Verificar reglas de seguridad con datos dinámicos
export function checkSecurityRules(gpsData, rules = cachedRules, geofences = cachedGeofences) {
    const alerts = [];

    if (!rules || !geofences) {
        return alerts; // No hay configuración cargada
    }

    const currentPoint = { lat: gpsData.latitude, lng: gpsData.longitude };
    const currentSpeed = gpsData.speed || 0;

    // Verificar velocidad global
    if (rules.maxSpeed && currentSpeed > rules.maxSpeed) {
        alerts.push({
            type: 'speed',
            severity: rules.speedAlertLevel || 'warning',
            message: `Velocidad excedida: ${currentSpeed.toFixed(1)} km/h (Límite: ${rules.maxSpeed} km/h)`,
            value: currentSpeed,
            limit: rules.maxSpeed
        });
    }

    // Verificar geocercas
    geofences.forEach(geofence => {
        if (!geofence.active) return;

        let isInside = false;

        if (geofence.type === 'polygon' && geofence.coordinates) {
            isInside = isPointInPolygon(currentPoint, geofence.coordinates);
        } else if (geofence.type === 'circle' && geofence.center) {
            isInside = isPointInCircle(currentPoint, geofence.center, geofence.radius);
        }

        if (isInside) {
            // Verificar si es zona restringida
            if (geofence.access === 'restricted') {
                alerts.push({
                    type: 'geofence',
                    severity: geofence.alertLevel || 'danger',
                    message: `Zona restringida: ${geofence.name}`,
                    geofence: geofence
                });
            }

            // Verificar velocidad específica de la zona
            if (geofence.maxSpeed && currentSpeed > geofence.maxSpeed) {
                alerts.push({
                    type: 'speed_zone',
                    severity: geofence.speedAlertLevel || 'warning',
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

// FUNCIONES CORREGIDAS PARA OBJETOS {lat, lng}
export function isPointInPolygon(point, polygon) {
    const { lat, lng } = point;
    let inside = false;

    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const pointI = polygon[i];
        const pointJ = polygon[j];

        // Verificar que los puntos existen
        if (!pointI || !pointJ) continue;

        const latI = pointI.lat;
        const lngI = pointI.lng;
        const latJ = pointJ.lat;
        const lngJ = pointJ.lng;

        const intersect = ((lngI > lng) !== (lngJ > lng)) &&
            (lat < (latJ - latI) * (lng - lngI) / (lngJ - lngI) + latI);

        if (intersect) inside = !inside;
    }

    return inside;
}

export function isPointInCircle(point, center, radiusKm) {
    const R = 6371;

    // Verificar que los datos existen
    if (!point || !center) return false;

    const lat1 = point.lat;
    const lng1 = point.lng;
    const lat2 = center.lat;
    const lng2 = center.lng;

    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;

    return distance <= radiusKm;
}

// Función auxiliar para debug
export function logGeofenceData(geofences) {
    console.log('Geocercas cargadas:', geofences);
    geofences.forEach((geofence, index) => {
        console.log(`Geocerca ${index + 1}:`, {
            name: geofence.name,
            type: geofence.type,
            coordinates: geofence.coordinates,
            center: geofence.center,
            radius: geofence.radius
        });
    });
}

// Limpiar listeners
export function cleanupListeners() {
    listeners.forEach(unsubscribe => unsubscribe());
    listeners = [];
}