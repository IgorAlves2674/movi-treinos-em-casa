import { EQUIPAMENTOS, EQUIPAMENTOS_SEMPRE_DISPONIVEIS, type Equipamento } from '@/content/exercises/types';
import type { ProfileRow } from '@/db/tables';

import type { GeneratorProfile } from './generator';

const KNOWN = new Set<string>([...EQUIPAMENTOS, ...EQUIPAMENTOS_SEMPRE_DISPONIVEIS]);

/**
 * Equipamentos guardados (texto JSON), só os que o app ainda tem. Perfis antigos
 * podem ter esteira, bicicleta ou elíptico, que saíram do app.
 */
export function parseEquipment(text: string | null | undefined): Equipamento[] {
  try {
    const list = JSON.parse(text ?? '[]') as unknown;
    return Array.isArray(list) ? (list.filter((x) => typeof x === 'string' && KNOWN.has(x)) as Equipamento[]) : [];
  } catch {
    return [];
  }
}

/** Converte o perfil salvo (SQLite) no que o gerador precisa. */
export function generatorProfile(p: ProfileRow): GeneratorProfile {
  const equipment = parseEquipment(p.equipment);
  return {
    level: p.level,
    goal: p.goal,
    minutes: p.minutes_per_session,
    equipment,
    avoidJumpsNoise: p.avoid_jumps_noise === 1,
    avoidImpact: p.avoid_impact === 1,
    dumbbellMaxKg: p.dumbbell_max_kg,
    barbellMaxKg: p.barbell_max_kg,
    rest: {
      ...(p.rest_sets_s != null ? { sets: p.rest_sets_s } : {}),
      ...(p.rest_circuit_exercise_s != null ? { circuitExercise: p.rest_circuit_exercise_s } : {}),
      ...(p.rest_circuit_round_s != null ? { circuitRound: p.rest_circuit_round_s } : {}),
    },
  };
}
