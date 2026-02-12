// app/utils/firebaseClient.js
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';
import 'firebase/compat/functions';
import 'firebase/compat/storage';


const firebaseConfig = {
    apiKey: "AIzaSyAlXOn0Ak1Z_9jB8fO-tlCO_O7mVxZOKdA",
    authDomain: "torre-de-control-8a023.firebaseapp.com",
    projectId: "torre-de-control-8a023",
    storageBucket: "torre-de-control-8a023.firebasestorage.app",
    messagingSenderId: "389181206564",
    appId: "1:389181206564:web:9fba53911eba66466f28b1",
    measurementId: "G-LBF41D2ZWD"
};


const app = firebase.initializeApp(firebaseConfig);

export const db = app.firestore();
export const fieldValue = firebase.firestore.FieldValue;
export const auth = app.auth();
export const storage = app.storage();
export const functions = app.functions()