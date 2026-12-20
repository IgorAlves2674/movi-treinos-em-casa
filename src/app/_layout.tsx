import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  Inter_900Black,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SplashIntro } from '@/components/SplashIntro';
import { migrateDbIfNeeded } from '@/db/migrations';
import { AuthProvider, useAuth } from '@/sync/AuthProvider';
import { SyncProvider } from '@/sync/SyncProvider';
import { colors, fonts, ink } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Inter_900Black,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName="movi.db" onInit={migrateDbIfNeeded}>
        <AuthProvider>
          <SyncProvider>
            <StatusBar style="light" />
            <AppStack />
            <Intro />
          </SyncProvider>
        </AuthProvider>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}

/** Abertura animada; some quando o login já foi conferido. */
function Intro() {
  const { status } = useAuth();
  return <SplashIntro ready={status !== 'loading'} />;
}

// Entrar e sair da conta: fade sobre fundo preto.
const afterLogin = { animation: 'fade', contentStyle: { backgroundColor: ink.bg } } as const;

/**
 * Telas do app. Sem login, só a tela de login fica disponível; com login, o app
 * inteiro (rotas protegidas do Expo Router). Sem Supabase configurado
 * (desenvolvimento offline), o app abre direto.
 */
function AppStack() {
  const { status } = useAuth();
  if (status === 'loading') return null;
  const signedIn = status === 'signed_in' || status === 'disabled';
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.semibold },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={signedIn}>
        {/* Depois do login: entra com fade sobre fundo preto (sem a tela branca deslizando). */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false, ...afterLogin }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false, ...afterLogin }} />
        <Stack.Screen name="player" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="fim-treino" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="treino" />
        <Stack.Screen name="registrar-peso" />
        <Stack.Screen name="teste-mensal" />
        <Stack.Screen name="atividade" />
        <Stack.Screen name="editar-perfil" />
        <Stack.Screen name="biblioteca" />
        <Stack.Screen name="configuracoes" />
        <Stack.Screen name="ajuda" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ headerShown: false, ...afterLogin }} />
      </Stack.Protected>
      {/* Abríveis com ou sem login (links da tela de entrada) */}
      <Stack.Screen name="termos" />
      <Stack.Screen name="privacidade" />
    </Stack>
  );
}
