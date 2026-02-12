// UserContext.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState } from 'react';
export const Context = createContext();

export function GlobalContext({ children }) {
    const [user, setUser] = useState(null);

    const upUser = async (user) => {
        setUser(user);
        try {
            await AsyncStorage.setItem('user', JSON.stringify(user)).then(() => {
                console.log("guardado");
            });
        } catch (error) {
            console.error('Error al guardar el usuario en AsyncStorage:', error);
        }
    };

    const loadUser_old = async () => {
        try {
            const storedUser = await AsyncStorage.getItem('user');
            if (storedUser !== null) {
                setUser(JSON.parse(storedUser));
            }
        } catch (error) {
            console.error('Error al cargar el usuario desde AsyncStorage:', error);
        }
    };



    const downUser = async () => {
        setUser(null);
        try {
            await AsyncStorage.removeItem('user');
        } catch (error) {
            console.error('Error al eliminar el usuario de AsyncStorage:', error);
        }
    };


    useEffect(() => {
        const loadUser = async () => {
            try {
                const storedUser = await AsyncStorage.getItem('user');
                if (storedUser !== null) {
                    setUser(JSON.parse(storedUser));
                }
            } catch (error) {
                console.error('Error al cargar el usuario desde AsyncStorage:', error);
            }
        };

        loadUser();
    }, []);


    // Registra el token de notificaciones al montar el componente

    return (
        <Context.Provider value={{ user, setUser, upUser, downUser }}>
            {children}
        </Context.Provider>
    );
}

export const useGlobalContext = () => useContext(Context);