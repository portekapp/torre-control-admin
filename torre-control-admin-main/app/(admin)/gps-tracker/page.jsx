import GPSRealtimeTracker from "@/app/components/GPSRealtimeTracker"; 
export const metadata = {
    title: 'GPS Tracker - Tiempo Real',
    description: 'Monitoreo en tiempo real del GPS T-Beam',
};

export default function GPSTrackerPage() {
    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
            <div className="container mx-auto px-4 max-w-6xl">
                <GPSRealtimeTracker />

                {/* Información adicional */}
                <div className="mt-8 bg-white rounded-lg shadow border p-6">
                    <h2 className="text-xl font-bold text-gray-800 mb-4">ℹ️ Información del Sistema</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
                        <div>
                            <h3 className="font-semibold mb-2">Características:</h3>
                            <ul className="list-disc list-inside space-y-1">
                                <li>Datos en tiempo real desde Firebase</li>
                                <li>Actualización automática cada 10 segundos</li>
                                <li>Compatible con T-Beam + ESP32</li>
                                <li>Recepción GPS con múltiples satélites</li>
                            </ul>
                        </div>
                        <div>
                            <h3 className="font-semibold mb-2">Estados:</h3>
                            <ul className="space-y-1">
                                <li className="flex items-center">
                                    <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                                    <span>FIX ACTIVO: 4+ satélites</span>
                                </li>
                                <li className="flex items-center">
                                    <div className="w-2 h-2 bg-yellow-500 rounded-full mr-2"></div>
                                    <span>BUSCANDO: Menos de 4 satélites</span>
                                </li>
                                <li className="flex items-center">
                                    <div className="w-2 h-2 bg-red-500 rounded-full mr-2"></div>
                                    <span>SIN SEÑAL: 0 satélites</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}