import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebaseClient'; // Ajusta la ruta según tu estructura

/**
 * Obtiene el nombre de un fraccionamiento dado su ID.
 * Útil para mostrar el nombre legible en tablas o perfiles.
 * * @param {string} fraccionamientoId - El ID del documento en la colección 'fraccionamientos'.
 * @returns {Promise<string>} - El nombre del fraccionamiento, 'Desconocido' si no existe, o 'Sin Asignar' si el ID es nulo.
 */
export const getFraccionamientoNameById = async (fraccionamientoId) => {
    if (!fraccionamientoId) return 'Sin Asignar';

    try {
        const docRef = doc(db, 'fraccionamientos', fraccionamientoId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            return docSnap.data().name || 'Nombre no disponible';
        } else {
            return 'Desconocido'; // El ID no existe en la base de datos
        }
    } catch (error) {
        console.error(`Error al obtener nombre del fraccionamiento (${fraccionamientoId}):`, error);
        return 'Error de carga';
    }
};