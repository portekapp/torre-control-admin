// components/ReservationDetailModal.jsx
"use client";
import React, { useState, useEffect } from 'react';
import moment from 'moment';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../utils/firebaseClient'; // Asegúrate que la ruta es correcta

export default function ReservationDetailModal({ event, onClose }) {
    // 1. Nuevos estados para guardar la info del usuario y el estado de carga
    const [userInfo, setUserInfo] = useState(null);
    const [loading, setLoading] = useState(true);

    // 2. useEffect se ejecuta cuando el modal recibe un nuevo evento
    useEffect(() => {
        // Si no hay evento o userId, no hacemos nada
        if (!event?.userId) {
            setLoading(false);
            return;
        }

        const fetchUserData = async () => {
            setLoading(true);
            try {
                // Buscamos el documento en la colección 'users' con el userId de la reservación
                const userRef = doc(db, 'users', event.userId);
                const userSnap = await getDoc(userRef);

                if (userSnap.exists()) {
                    setUserInfo(userSnap.data()); // Guardamos la data del usuario en el estado
                } else {
                    console.warn(`Usuario con ID ${event.userId} no encontrado.`);
                    setUserInfo(null);
                }
            } catch (error) {
                console.error("Error al buscar datos del usuario:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchUserData();

    }, [event?.userId]); // El efecto se vuelve a ejecutar si cambia el userId del evento

    if (!event) return null;

    const startTime = event.startTime ? moment(event.startTime.toDate()).format('LLL') : 'N/A';
    const endTime = event.endTime ? moment(event.endTime.toDate()).format('LT') : 'N/A';

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
            <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-md relative">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-500 hover:text-gray-800 text-2xl"
                >
                    &times;
                </button>
                <h2 className="text-2xl font-bold mb-6">Detalles de la Reservación</h2>

                <div className="space-y-4">
                    <div>
                        <p className="text-sm font-semibold text-gray-500">Amenidad</p>
                        <p className="text-lg text-gray-800">{event.amenityName}</p>
                    </div>

                    {/* --- 3. SECCIÓN ACTUALIZADA CON DATOS DE FIRESTORE --- */}
                    <div>
                        <p className="text-sm font-semibold text-gray-500">Reservado por</p>
                        <p className="text-lg text-gray-800">
                            {loading ? 'Cargando...' : (userInfo ? userInfo.name : event.userName)}
                        </p>
                    </div>

                    <div>
                        <p className="text-sm font-semibold text-gray-500">Propiedad Relacionada</p>
                        <p className="text-lg text-gray-800">
                            {loading ? 'Cargando...' : (userInfo ? userInfo.houseNumber : 'N/A')}
                        </p>
                    </div>

                    <div>
                        <p className="text-sm font-semibold text-gray-500">Fecha y Hora</p>
                        <p className="text-lg text-gray-800">{startTime} - {endTime}</p>
                    </div>
                </div>

                <div className="flex justify-end mt-8">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300"
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}