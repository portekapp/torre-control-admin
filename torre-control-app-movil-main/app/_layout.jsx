import { Slot } from 'expo-router';
import { AuthProvider } from './context/AuthContext';
import { GlobalContext } from './utils/GlobalContext';

// Importar los componentes de Gluestack
import { config } from "@gluestack-ui/config"; // <--- Esta línea ahora funcionará
import { GluestackUIProvider } from "@gluestack-ui/themed";
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function RootLayout() {
  return (
    <GluestackUIProvider config={config}>
      <SafeAreaProvider>
        <GlobalContext>
          <AuthProvider>
            <Slot />
          </AuthProvider>
        </GlobalContext>
      </SafeAreaProvider>
    </GluestackUIProvider>
  );
}