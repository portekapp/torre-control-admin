import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyAlXOn0Ak1Z_9jB8fO-tlCO_O7mVxZOKdA",
  authDomain: "torre-de-control-8a023.firebaseapp.com",
  databaseURL: "https://torre-de-control-8a023-default-rtdb.firebaseio.com",
  projectId: "torre-de-control-8a023",
  storageBucket: "torre-de-control-8a023.firebasestorage.app",
  messagingSenderId: "389181206564",
  appId: "1:389181206564:web:9fba53911eba66466f28b1"
};

// Inicializar Firebase para Realtime Database
const app = initializeApp(firebaseConfig, 'realtime-db');
export const realtimeDb = getDatabase(app);