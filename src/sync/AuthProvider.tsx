import type { Session } from '@supabase/supabase-js';
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { claimLocalData } from '@/db/localData';
import { supabase } from '@/lib/supabase';

/**
 * Login (etapa 11): conta de verdade com e-mail e senha ou Google. Sem login
 * anônimo: o app abre na tela de login até a pessoa entrar.
 *
 * Depois do primeiro login, a sessão fica salva no celular e o app funciona
 * offline normalmente.
 */
type AuthState = {
  session: Session | null;
  /** Só aparece depois de conferir que os dados do celular são desta conta. */
  userId: string | null;
  /** 'disabled' = Supabase não configurado (desenvolvimento só com dados locais) */
  status: 'loading' | 'signed_in' | 'signed_out' | 'disabled';
};

const AuthContext = createContext<AuthState>({ session: null, userId: null, status: 'loading' });

export function AuthProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [session, setSession] = useState<Session | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [status, setStatus] = useState<AuthState['status']>(supabase ? 'loading' : 'disabled');

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let cancelled = false;
    let current: string | null = null;

    // Toda mudança de sessão passa por aqui: entrar, sair, renovar.
    const apply = async (s: Session | null) => {
      // Sessão anônima de antes do login de verdade (versões de desenvolvimento): sai dela.
      if (s?.user.is_anonymous) {
        await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
        s = null;
      }
      const uid = s?.user.id ?? null;
      setSession(s);
      if (uid && uid !== current) {
        current = uid;
        // Antes de sincronizar: dados de outra conta saem do celular.
        await claimLocalData(db, uid);
      }
      if (!uid) current = null;
      if (cancelled) return;
      setUserId(uid);
      setStatus(uid ? 'signed_in' : 'signed_out');
    };

    // Uma de cada vez, na ordem: a conferência dos dados termina antes da próxima sessão.
    let queue = Promise.resolve();
    const enqueue = (s: Session | null) => {
      queue = queue.then(() => apply(s)).catch(() => undefined);
    };
    client.auth.getSession().then(({ data }) => enqueue(data.session));
    const { data: sub } = client.auth.onAuthStateChange((_event, s) => {
      // Fora do callback (recomendação do Supabase: não chamar o banco aqui dentro).
      setTimeout(() => enqueue(s), 0);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [db]);

  return <AuthContext.Provider value={{ session, userId, status }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
