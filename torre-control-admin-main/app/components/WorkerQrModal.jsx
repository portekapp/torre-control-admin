"use client";
import React, { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';

export default function WorkerQrModal({ user, onClose }) {
    if (!user) return null;

    const qrRef = useRef(null);

    const handleDownloadQR = () => {
        const canvas = qrRef.current.querySelector('canvas');
        if (canvas) {
            const pngUrl = canvas.toDataURL("image/png").replace("image/png", "image/octet-stream");
            const downloadLink = document.createElement("a");
            downloadLink.href = pngUrl;
            downloadLink.download = `qr_trabajador_${user.name.replace(/ /g, '_')}.png`;
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
            <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-sm text-center">
                <h2 className="text-2xl font-bold mb-2">Código QR para:</h2>
                <p className="text-xl text-gray-700 mb-6">{user.name}</p>

                <div ref={qrRef} className="flex justify-center mb-6">
                    <QRCodeCanvas
                        value={user.id} // El contenido del QR es el doc.id
                        size={256}
                        level={"H"}
                        includeMargin={true}
                    />
                </div>

                <div className="flex flex-col gap-4">
                    <button
                        onClick={handleDownloadQR}
                        className="w-full px-4 py-3 bg-blue-600 text-white rounded hover:bg-blue-700 font-semibold"
                    >
                        Descargar QR
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-full px-4 py-3 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 font-semibold"
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}