// app/(admin)/residencial/page.jsx
"use client";
import React, { useState } from 'react';
import { useCollection } from 'react-firebase-hooks/firestore';
import { collection, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/app/utils/firebaseClient';
import ResidencialForm from '@/app/components/ResidencialForm';

export default function ResidencialPage() {
    const [residentials, loading, error] = useCollection(collection(db, 'residentials'));
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedResidencial, setSelectedResidencial] = useState(null);

    const handleDelete = async (id) => {
        if (confirm("¿Seguro que quieres eliminar este residencial?")) {
            await deleteDoc(doc(db, 'residentials', id));
        }
    };

    // Función para obtener el nombre del residencial vinculado
    const getLinkedName = (linkedId) => {
        if (!linkedId || !residentials) return "Ninguno";
        const linkedRes = residentials.docs.find(doc => doc.id === linkedId);
        return linkedRes ? linkedRes.data().name : "ID no encontrado";
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold">Gestión de Residencial</h1>
                <button onClick={() => { setSelectedResidencial(null); setIsModalOpen(true); }} className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700">
                    + Nuevo Residencial
                </button>
            </div>

            {isModalOpen && (
                <ResidencialForm
                    residencial={selectedResidencial}
                    onClose={() => setIsModalOpen(false)}
                />
            )}

            <div className="bg-white shadow-md rounded-lg p-4">
                <table className="min-w-full">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="p-2 text-left">Logo</th>
                            <th className="p-2 text-left">Nombre</th>
                            <th className="p-2 text-left">Responsable</th>
                            <th className="p-2 text-left">Vinculado a</th>
                            <th className="p-2 text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        {error && <tr><td colSpan="5">Error: {error.message}</td></tr>}
                        {loading && <tr><td colSpan="5">Cargando...</td></tr>}
                        {residentials && residentials.docs.map(res => (
                            <tr key={res.id}>
                                <td className="p-2">
                                    <img src={res.data().logoUrl || 'https://via.placeholder.com/40'} alt="Logo" className="h-10 w-10 rounded-full object-cover" />
                                </td>
                                <td className="p-2">{res.data().name}</td>
                                <td className="p-2">{res.data().responsible}</td>
                                <td className="p-2">{getLinkedName(res.data().linkedResidentialId)}</td>
                                <td className="p-2 text-right">
                                    <button onClick={() => { setSelectedResidencial({ id: res.id, ...res.data() }); setIsModalOpen(true); }} className="text-indigo-600 hover:text-indigo-900 mr-4">Editar</button>
                                    <button onClick={() => handleDelete(res.id)} className="text-red-600 hover:text-red-900">Eliminar</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}