// components/ResidencialForm.jsx
"use client";
import React, { useState, useEffect } from 'react';
import { doc, setDoc, addDoc, collection } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage, db } from '../utils/firebaseClient';
import { useCollection } from 'react-firebase-hooks/firestore';

export default function ResidencialForm({ residencial, onClose }) {
    const [formData, setFormData] = useState({ name: '', responsible: '', phone: '', address: '', linkedResidentialId: '' });
    const [logoFile, setLogoFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const isEditing = !!residencial;

    const [residentials] = useCollection(collection(db, 'residentials'));

    useEffect(() => {
        if (isEditing) {
            setFormData(residencial);
        }
    }, [residencial, isEditing]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleLogoChange = (e) => {
        if (e.target.files[0]) {
            setLogoFile(e.target.files[0]);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setUploading(true);

        let logoUrl = isEditing ? formData.logoUrl : '';

        if (logoFile) {
            const storageRef = ref(storage, `logos/${Date.now()}_${logoFile.name}`);
            await uploadBytes(storageRef, logoFile);
            logoUrl = await getDownloadURL(storageRef);
        }

        const dataToSave = { ...formData, logoUrl };

        if (isEditing) {
            await setDoc(doc(db, 'residentials', residencial.id), dataToSave, { merge: true });
        } else {
            await addDoc(collection(db, 'residentials'), dataToSave);
        }

        setUploading(false);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
            <div className="bg-white p-8 rounded-lg w-full max-w-lg">
                <h2 className="text-2xl font-bold mb-6">{isEditing ? 'Editar Residencial' : 'Nuevo Residencial'}</h2>
                <form onSubmit={handleSubmit}>
                    <input name="name" value={formData.name || ''} onChange={handleChange} placeholder="Nombre del Residencial" className="w-full p-2 mb-4 border rounded" />
                    <input name="responsible" value={formData.responsible || ''} onChange={handleChange} placeholder="Responsable" className="w-full p-2 mb-4 border rounded" />
                    <input name="phone" value={formData.phone || ''} onChange={handleChange} placeholder="Teléfono" className="w-full p-2 mb-4 border rounded" />
                    <input name="address" value={formData.address || ''} onChange={handleChange} placeholder="Dirección" className="w-full p-2 mb-4 border rounded" />

                    <label className="block mb-2">Logotipo</label>
                    <input type="file" onChange={handleLogoChange} className="w-full p-2 mb-4 border rounded" />

                    <label className="block mb-2">Vincular con otro Residencial (para QR)</label>
                    <select name="linkedResidentialId" value={formData.linkedResidentialId || ''} onChange={handleChange} className="w-full p-2 mb-4 border rounded">
                        <option value="">Sin vincular</option>
                        {residentials && residentials.docs
                            .filter(res => !isEditing || res.id !== residencial.id)
                            .map(res => (
                                <option key={res.id} value={res.id}>{res.data().name}</option>
                            ))}
                    </select>

                    <div className="flex justify-end gap-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-300 rounded">Cancelar</button>
                        <button type="submit" disabled={uploading} className="px-4 py-2 bg-blue-600 text-white rounded">
                            {uploading ? 'Guardando...' : 'Guardar'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}