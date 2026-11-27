/**
 * Dados guardados no celular: de quem são e como apagar tudo.
 *
 * O celular guarda os dados de uma conta por vez. Ao entrar com outra conta (ou
 * ao sair), tudo é apagado antes de sincronizar, para os dados de uma pessoa
 * nunca irem para a conta de outra.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { emitDataChange } from './events';
import { SYNCED_TABLES } from './tables';

const OWNER_KEY = 'owner_user_id';

/** Apaga todos os dados do app neste celular (tabelas e cursores da sincronização). */
export async function clearLocalData(db: SQLiteDatabase): Promise<void> {
  const names = SYNCED_TABLES.map((t) => t.name);
  await db.withTransactionAsync(async () => {
    for (const name of names) await db.runAsync(`DELETE FROM ${name}`);
    await db.runAsync('DELETE FROM sync_state');
    await db.runAsync('DELETE FROM app_meta WHERE key = ?', [OWNER_KEY]);
  });
  emitDataChange(names, 'local');
}

/**
 * Garante que os dados do celular são desta conta. Se forem de outra (ou de
 * antes do login), apaga tudo; os dados da conta vêm do servidor na sincronização.
 */
export async function claimLocalData(db: SQLiteDatabase, userId: string): Promise<void> {
  const row = await db.getFirstAsync<{ value: string | null }>('SELECT value FROM app_meta WHERE key = ?', [OWNER_KEY]);
  if (row?.value === userId) return;
  await clearLocalData(db);
  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [OWNER_KEY, userId]);
}
