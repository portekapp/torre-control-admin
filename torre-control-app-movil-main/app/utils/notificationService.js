import * as Notifications from 'expo-notifications';
import { doc, updateDoc } from 'firebase/firestore';
import { Alert } from 'react-native'; // Asegúrate de importar Alert
import { db } from './firebaseClient';

// --- DEFINICIÓN DE LA CATEGORÍA DE NOTIFICACIÓN CON BOTONES ---
export const VISIT_APPROVAL_CATEGORY = 'VISIT_APPROVAL';

// Función para generar un nuevo QR ID (necesario al aceptar)
const generateQrId = () => {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substring(2, 9);
    return `${timestamp}-${randomPart}`;
};

export async function defineNotificationCategories() {
    // 1. Definir la CATEGORÍA
    await Notifications.setNotificationCategoryAsync(VISIT_APPROVAL_CATEGORY, [
        {
            identifier: 'accept',
            buttonTitle: '✅ Permitir Acceso',
            options: {
                opensAppToForeground: false,
            },
        },
        {
            identifier: 'reject',
            buttonTitle: '❌ Rechazar',
            options: {
                opensAppToForeground: false,
                isDestructive: true,
            },
        },
    ]);
}

// --- FUNCIÓN QUE MANEJA LA ACCIÓN (AL TOCAR EL BOTÓN) ---
export function handleNotificationResponse(response) {
    const actionIdentifier = response.actionIdentifier;
    const data = response.notification.request.content.data;
    const visitId = data.visitId;
    const isResponseUsed = actionIdentifier === 'accept' || actionIdentifier === 'reject';

    if (!visitId || !isResponseUsed) {
        // Si solo tocan la notificación (no el botón), ignoramos la lógica de DB
        return;
    }

    let newStatus = '';

    if (actionIdentifier === 'accept') {
        newStatus = 'active';
        Alert.alert("Aprobación Enviada", "La entrada ha sido aprobada. El QR está activo.");
    } else if (actionIdentifier === 'reject') {
        newStatus = 'rejected';
        Alert.alert("Rechazo Enviado", "La entrada ha sido rechazada.");
    }

    if (newStatus) {
        updateVisitStatus(visitId, newStatus);
    }
}

// Función para actualizar Firestore
async function updateVisitStatus(visitId, status) {
    try {
        const visitRef = doc(db, 'visits', visitId);

        let updateData = {
            status: status,
            rejectedAt: status === 'rejected' ? new Date() : null,
            approvedAt: status === 'active' ? new Date() : null,
        };

        if (status === 'active') {
            // Generar el QRID al momento de aprobar
            updateData.qrId = generateQrId();
        }

        await updateDoc(visitRef, updateData);

    } catch (e) {
        console.error("Error al actualizar visita desde push:", e);
        Alert.alert("Error Push", "No se pudo actualizar la visita en Firestore.");
    }
}

let notificationListener = null;
let notificationResponseListener = null;

export function setupNotificationListeners() {
    notificationListener = Notifications.addNotificationReceivedListener(() => { });
    notificationResponseListener = Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);
}

export function cleanupNotificationListeners() {
    if (notificationListener) {
        notificationListener.remove();   // ✅ MÉTODO CORRECTO
        notificationListener = null;
    }

    if (notificationResponseListener) {
        notificationResponseListener.remove();   // ✅ MÉTODO CORRECTO
        notificationResponseListener = null;
    }
}
