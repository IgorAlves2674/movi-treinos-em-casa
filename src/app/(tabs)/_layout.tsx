import { Redirect, Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BoltIcon, ChartIcon, DumbbellIcon, HomeIcon, PersonIcon } from '@/components/icons';
import { strings } from '@/i18n';
import { useProfile } from '@/profile/useProfile';
import { useSync } from '@/sync/SyncProvider';
import { colors, fonts, ink } from '@/theme';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { profile, loading } = useProfile();
  const { ready } = useSync();
  // Fundo preto já enquanto lê o perfil, para não piscar branco depois do login.
  if (loading) return <Loading />;
  // Logo depois do login, o perfil pode ainda estar vindo do servidor.
  if (!profile && !ready) return <Loading message={strings.login.loadingData} />;
  // Sem onboarding concluído, o app abre no onboarding (spec seção 4).
  if (!profile) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: ink.text,
        tabBarInactiveTintColor: ink.faint,
        tabBarStyle: {
          backgroundColor: ink.bg,
          borderTopColor: ink.border,
          borderTopWidth: 1,
          height: 68 + insets.bottom,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12, marginTop: 2 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: strings.tabs.home,
          tabBarIcon: ({ color }) => <HomeIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="treinos"
        options={{
          title: strings.tabs.workouts,
          tabBarIcon: ({ color }) => <DumbbellIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="avulso"
        options={{
          title: strings.tabs.custom,
          tabBarIcon: ({ color }) => <BoltIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="evolucao"
        options={{
          title: strings.tabs.progress,
          tabBarIcon: ({ color }) => <ChartIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: strings.tabs.profile,
          tabBarIcon: ({ color }) => <PersonIcon color={color} />,
        }}
      />
    </Tabs>
  );
}

/** Espera entre o login e o app: preto e branco, como o login e o onboarding. */
function Loading({ message }: { message?: string }) {
  return (
    <View style={styles.loading}>
      <StatusBar style="light" />
      {message ? (
        <>
          <Text style={styles.logo}>movi.</Text>
          <View style={styles.status}>
            <ActivityIndicator color={ink.text} />
            <Text style={styles.message}>{message}</Text>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28, backgroundColor: ink.bg },
  logo: { fontFamily: fonts.black, fontSize: 48, letterSpacing: -1.8, color: ink.text, includeFontPadding: false },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  message: { fontFamily: fonts.medium, fontSize: 14, color: ink.muted },
});
