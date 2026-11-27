/**
 * Excluir conta (obrigatório nas lojas, spec seção 3 e 10).
 *
 * 1. No servidor: apaga o usuário (função `delete_my_account`); todos os dados
 *    vão junto (on delete cascade). Precisa de internet: sem isso, nada é apagado,
 *    para não sobrar dado no servidor sem a pessoa saber.
 * 2. No celular: apaga todos os dados e sai da conta (volta para o login).
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { supabase } from '@/lib/supabase';
import { signOut } from '@/sync/authActions';

export type DeleteResult = 'ok' | 'error';

export async function deleteAccount(db: SQLiteDatabase): Promise<DeleteResult> {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      try {
        const { error } = await supabase.rpc('delete_my_account');
        if (error) return 'error';
      } catch {
        return 'error';
      }
    }
  }
  await signOut(db);
  return 'ok';
}
