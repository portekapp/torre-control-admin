import { router } from 'expo-router';
import React, { useState } from 'react';
import {
    Alert,
    ImageBackground,
    KeyboardAvoidingView,
    Platform,
    ScrollView
} from 'react-native';
import { useAuth } from '../context/AuthContext';

// --- IMPORTACIONES DE GLUESTACK UI Y LUCIDE ICONS ---
import {
    Box,
    Button,
    ButtonSpinner,
    ButtonText,
    Divider,
    FormControl,
    Heading,
    Icon,
    Image,
    Input,
    InputField,
    Pressable,
    Text,
    VStack
} from '@gluestack-ui/themed';
import { Link } from 'expo-router';
import { Eye, EyeOff, Lock, Mail, UserPlus } from 'lucide-react-native';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Campos requeridos", "Por favor, ingresa tu correo y contraseña.");
      return;
    }
    setIsLoading(true);
    try {
      await login(email, password);
      router.replace('/(app)');
    } catch (error) {
      Alert.alert("Error de Acceso", "El correo o la contraseña son incorrectos.");
      console.log(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ImageBackground
      source={{ uri: 'https://firebasestorage.googleapis.com/v0/b/dslb-wsb-cdn-americas.appspot.com/o/portek%2Fcircle-scatter-haikei.png?alt=media&token=6b91cf77-3286-49fb-b2dd-a74a89953c98' }}
      style={{ flex: 1 }}
      resizeMode="cover"
    >
      <Box
        flex={1}
        justifyContent="center"
        backgroundColor="rgba(255, 255, 255, 0.4)" // Overlay blanco semi-transparente
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            keyboardShouldPersistTaps="handled"
          >
            <Box p="$8" mt={"$12"}>


              <Box
                flex={1}
                alignItems="center"
                justifyContent="center"

              >
                <Image
                  source={require("../../assets/images/3.png")}
                  height={200}
                  width={200}
                  resizeMode="contain"
                  borderRadius={16}
                />
              </Box>

              {/* --- HEADER CON TEMA CLARO --- */}
              <VStack space="md" mb="$12" alignItems="center">
                <Heading size="3xl" color="$black" fontWeight="$bold">
                  Iniciar Sesión
                </Heading>
              </VStack>

              {/* --- FORMULARIO CON TEMA CLARO --- */}
              <VStack space="xl" bg="rgba(255, 255, 255, 0.95)" p="$6" rounded="$2xl" shadow="md">
                <FormControl>
                  <Input
                    variant="underlined"
                    size="lg"
                    borderColor="$coolGray300"
                    sx={{
                      ":focus": { borderColor: "$black" },
                      backgroundColor: "rgba(255, 255, 255, 0.8)"
                    }}
                  >
                    <Icon as={Mail} size="md" color="$coolGray500" mr="$3" />
                    <InputField
                      type="text"
                      placeholder="Correo electrónico"
                      placeholderTextColor="$coolGray500"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      color="$black"
                    />
                  </Input>
                </FormControl>

                <FormControl>
                  <Input
                    variant="underlined"
                    size="lg"
                    borderColor="$coolGray300"
                    sx={{
                      ":focus": { borderColor: "$black" },
                      backgroundColor: "rgba(255, 255, 255, 0.8)"
                    }}
                  >
                    <Icon as={Lock} size="md" color="$coolGray500" mr="$3" />
                    <InputField
                      type={showPassword ? "text" : "password"}
                      placeholder="Contraseña"
                      placeholderTextColor="$coolGray500"
                      value={password}
                      onChangeText={setPassword}
                      color="$black"
                    />
                    <Pressable onPress={() => setShowPassword(prev => !prev)} p="$3">
                      <Icon as={showPassword ? EyeOff : Eye} color="$coolGray500" />
                    </Pressable>
                  </Input>
                </FormControl>

                <Button
                  size="lg"
                  mt="$6"
                  bg="$black"
                  sx={{
                    ":hover": { bg: "$coolGray800" },
                    ":active": { opacity: 0.9 }
                  }}
                  onPress={handleLogin}
                  isDisabled={isLoading}
                  rounded="$lg"
                  shadow="sm"
                >
                  {isLoading && <ButtonSpinner color="$white" />}
                  <ButtonText color="$white" fontWeight="$bold">
                    {isLoading ? "Verificando..." : "Entrar"}
                  </ButtonText>
                </Button>
              </VStack>

              {/* --- ENLACES Y DIVISOR --- */}
              <Box mt="$6" alignItems="center">
                <Link href="/recuperar" asChild>
                  <Pressable>
                    <Text color="$coolGray600" fontWeight="$medium" fontSize="$sm">
                      ¿Olvidaste tu contraseña?
                    </Text>
                  </Pressable>
                </Link>
              </Box>

              <Box flexDirection="row" alignItems="center" my="$8">
                <Divider flex={1} bg="$coolGray300" />
                <Text mx="$4" color="$coolGray500" size="xs" fontWeight="$medium">
                  O bien
                </Text>
                <Divider flex={1} bg="$coolGray300" />
              </Box>

              <Link href="/pre-registro" asChild>
                <Button
                  variant="outline"
                  size="lg"
                  borderColor="$coolGray400"
                  rounded="$lg"
                  bg="rgba(255, 255, 255, 0.9)"
                  sx={{
                    ":active": { backgroundColor: "$coolGray100" }
                  }}
                >
                  <Icon as={UserPlus} size="sm" color="$coolGray800" mr="$2" />
                  <ButtonText color="$coolGray800" fontWeight="$medium">
                    Soy una visita
                  </ButtonText>
                </Button>
              </Link>

              <Box flexDirection="row" alignItems="center" my="$8">
                <Divider flex={1} bg="$coolGray300" />
                <Text mx="$4" color="$coolGray500" size="xs" fontWeight="$medium">
                  Versión 1.1.1
                </Text>
                <Divider flex={1} bg="$coolGray300" />
              </Box>
            </Box>
          </ScrollView>
        </KeyboardAvoidingView>
      </Box>
    </ImageBackground>
  );
}