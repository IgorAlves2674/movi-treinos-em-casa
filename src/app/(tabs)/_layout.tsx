import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChartIcon, DumbbellIcon, HomeIcon, PersonIcon } from '@/components/icons';
import { T } from '@/components/ui';
import { strings } from '@/i18n';
import { useProfile } from '@/profile/useProfile';
import { useSync } from '@/sync/SyncProvider';
import { colors, fonts, spacing } from '@/theme';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { profile, loading } = useProfile();
  const { ready } = useSync();
  if (loading) return null;
  // Logo depois do login, o perfil pode ainda estar vindo do servidor.
  if (!profile && !ready)
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
        <T variant="body" color={colors.textSecondary}>
          {strings.login.loadingData}
        </T>
      </View>
    );
  // Sem onboarding concluído, o app abre no onboarding (spec seção 4).
  if (!profile) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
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

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, backgroundColor: colors.background },
});
