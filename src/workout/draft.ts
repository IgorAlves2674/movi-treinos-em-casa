import { useSyncExternalStore } from 'react';

import type { Equipamento } from '@/content/exercises/types';

import type { GeneratorProfile, Workout } from './generator';

/**
 * Treino montado e ainda não começado (fica só na memória). O player e o
 * histórico (etapa 6) vão gravar o treino feito no banco.
 */
export type Draft = {
  workout: Workout;
  minutes: GeneratorProfile['minutes'];
  /** Treino do plano semanal ou avulso (vai para o histórico). */
  kind: 'avulso' | 'plano';
  /** Treino do plano: qual da semana (1..total). */
  plan?: { week: number; n: number; total: number };
  /** Avulso: equipamentos escolhidos para hoje (senão, os do perfil). */
  equipment?: Equipamento[];
  /** Treino do plano que só dá para ver agora (ex.: já treinou hoje): o motivo aparece no lugar de começar. */
  blocked?: string;
};
let current: Draft | null = null;
const listeners = new Set<() => void>();

export function setDraft(draft: Draft) {
  current = draft;
  for (const l of listeners) l();
}

export function useDraft(): Draft | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}
