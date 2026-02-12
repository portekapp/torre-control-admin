'use client';
import { useState } from 'react';
import GeofenceManager from '@/app/components/GeofenceManager'; 
import SecurityRulesManager from '@/app/components/SecurityRulesManager';

export default function SecurityAdminPage() {
    const [activeTab, setActiveTab] = useState('geofences');

    return (
        <div className="min-h-screen bg-gray-50 py-8">
            <div className="container mx-auto px-4 max-w-6xl">
                <div className="mb-6">
                    <h1 className="text-3xl font-bold text-gray-800 mb-2">
                        🛡️ Panel de Seguridad Residencial
                    </h1>
                    <p className="text-gray-600">
                        Configura geocercas y reglas de seguridad para el monitoreo GPS
                    </p>
                </div>

                {/* Tabs */}
                <div className="mb-6">
                    <div className="border-b border-gray-200">
                        <nav className="-mb-px flex space-x-8">
                            <button
                                onClick={() => setActiveTab('geofences')}
                                className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'geofences'
                                        ? 'border-blue-500 text-blue-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700'
                                    }`}
                            >
                                🗺️ Geocercas
                            </button>
                            <button
                                onClick={() => setActiveTab('rules')}
                                className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'rules'
                                        ? 'border-blue-500 text-blue-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700'
                                    }`}
                            >
                                ⚙️ Reglas Globales
                            </button>
                        </nav>
                    </div>
                </div>

                {/* Content */}
                {activeTab === 'geofences' && <GeofenceManager />}
                {activeTab === 'rules' && <SecurityRulesManager />}
            </div>
        </div>
    );
}