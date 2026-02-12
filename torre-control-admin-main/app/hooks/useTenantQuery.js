import { useAuth } from '@/app/contexts/AuthContext';
import { db } from '@/app/utils/firebaseClient';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { useCollection } from 'react-firebase-hooks/firestore';

/**
 * Hook inteligente para filtrar datos por Fraccionamiento (Tenant).
 *
 * @param {string} collectionName
 * @param {string} sortField
 * @param {'asc' | 'desc'} sortDirection
 */
export function useTenantQuery(
    collectionName,
    sortField = 'createdAt',
    sortDirection = 'desc'
) {
    const { user } = useAuth();

    const constraints = [];

    // Seguridad multi-tenant
    if (user?.role === 'fraccionamiento_admin') {
        if (user.fraccionamientoId) {
            constraints.push(where('fraccionamientoId', '==', user.fraccionamientoId));
        } else {
            console.error('Admin sin fraccionamientoId');
            // dejamos constraints vacío → no rompe hooks
        }
    }

    // Ordenamiento
    if (sortField) {
        constraints.push(orderBy(sortField, sortDirection));
    }

    // 🔑 QUERY CONTROLADA (null es válido)
    const q = user
        ? query(collection(db, collectionName), ...constraints)
        : null;

    return useCollection(q);
}
