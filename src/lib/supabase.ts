import 'expo-sqlite/localStorage/install';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Cliente do Supabase. Fica `null` se as variáveis de ambiente não estiverem
 * configuradas: o app continua funcionando só com o banco local (offline-first).
 */
export const supabase: SupabaseClient | null =
  supabaseUrl && supabasePublishableKey
    ? createClient(supabaseUrl, supabasePublishableKey, {
        auth: {
          storage: localStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          // Login com Google: o app troca um código pela sessão (mais seguro em apps).
          flowType: 'pkce',
        },
      })
    : null;

if (!supabase) {
  console.warn(
    '[movi] Supabase não configurado. Crie movi-app/.env.local a partir de .env.example. ' +
      'O app vai funcionar só com os dados locais.',
  );
}

if (supabase) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
