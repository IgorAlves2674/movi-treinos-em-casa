/**
 * Plano de treinos (spec 7.1, mudado em 03/12/2026): um ciclo de 4 semanas, montado
 * de uma vez. Cada semana tem um treino por dia de treino do perfil (ex.: 3 dias →
 * treinos 1, 2 e 3), sem dia fixo da semana. Quando o ciclo acaba, o próximo é
 * montado sozinho. Os treinos do plano valem um por dia do calendário.
 *
 * Cada semana fica numa linha de `weekly_plans` (week_start = segunda da semana), com
 * `workouts` = { cycleStart, week, workouts } (ver `PlanWeek`).
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { getExercicio } from '@/content/exercises';
import { insertRow, updateRow } from '@/db/repository';
import type { Feeling, ProfileRow, WeeklyPlanRow } from '@/db/tables';
import { addDays, localDate, daysBetween, weekStart } from '@/lib/dates';

import { generateWeek, mainExerciseIds, type GeneratorProfile, type Workout } from './generator';
import { applyProgression, type ExerciseSession, type History, type LoggedSet } from './progression';
import { lastWorkoutExerciseIds } from './session';

/**
 * Versão das regras do plano. Mudou a regra, os planos já montados são refeitos.
 * v2: cardio só no circuito e sem cardio com aparelho. v3: ciclo de 4 semanas.
 * v4: séries sorteadas entre os exercícios grandes (não mais sempre pernas + empurrar).
 */
const PLAN_RULES = 4;

/** Semanas de cada ciclo do plano. */
export const CYCLE_WEEKS = 4;

/** O que do perfil muda o plano. Se mudar, as semanas que faltam do ciclo são refeitas. */
export function profileKey(p: ProfileRow): string {
  return JSON.stringify([
    PLAN_RULES,
    p.days_per_week,
    p.minutes_per_session,
    p.level,
    p.goal,
    p.equipment,
    p.avoid_jumps_noise,
    p.avoid_impact,
    p.rest_sets_s,
    p.rest_circuit_exercise_s,
    p.rest_circuit_round_s,
  ]);
}

/** Uma semana do plano: de qual ciclo (segunda em que começou), qual semana (1..4) e os treinos. */
export type PlanWeek = { cycleStart: string; week: number; workouts: Workout[] };

export function parsePlanWeek(row: WeeklyPlanRow | undefined | null): PlanWeek | null {
  if (!row) return null;
  try {
    const v = JSON.parse(row.workouts) as Partial<PlanWeek> | unknown[];
    if (!v || Array.isArray(v)) return null; // formato antigo (plano semanal solto)
    if (typeof v.cycleStart !== 'string' || typeof v.week !== 'number' || !Array.isArray(v.workouts)) return null;
    return v as PlanWeek;
  } catch {
    return null;
  }
}

/** Linhas de plano entre duas segundas (inclusive); a mais nova primeiro em cada semana. */
export const PLAN_ROWS_SQL = `SELECT * FROM weekly_plans
  WHERE deleted_at IS NULL AND week_start >= ? AND week_start <= ?
  ORDER BY week_start, updated_at DESC`;

/** Treinos do plano concluídos a partir de um instante (ISO). */
export const PLAN_DONE_SQL = `SELECT finished_at FROM workout_sessions
  WHERE deleted_at IS NULL AND kind = 'plano' AND finished_at IS NOT NULL AND finished_at >= ?
  ORDER BY finished_at`;

/** Início do dia (00:00 local) em ISO, para comparar com `finished_at`. */
export function dayStartIso(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toISOString();
}

/** Uma linha por semana (se houver duas, de celulares diferentes, vale a mais nova). */
export function latestByWeek(rows: readonly WeeklyPlanRow[]): Map<string, WeeklyPlanRow> {
  const out = new Map<string, WeeklyPlanRow>();
  for (const r of rows) if (!out.has(r.week_start)) out.set(r.week_start, r);
  return out;
}

const exists = (w: PlanWeek | null) =>
  !!w && w.workouts.length > 0 && w.workouts.every((x) => x.blocks.every((b) => b.items.every((i) => getExercicio(i.exerciseId))));

/** Janela de linhas que interessa para achar o ciclo de uma semana. */
export const cycleWindow = (week: string): [string, string] => [addDays(week, -7 * CYCLE_WEEKS), addDays(week, 7 * CYCLE_WEEKS)];

/**
 * Ciclo em que a semana `week` está, pelas linhas salvas: a própria semana diz o
 * ciclo; sem ela, a semana anterior (se o ciclo dela ainda não acabou). null = não há.
 */
export function cycleOf(byWeek: Map<string, WeeklyPlanRow>, week: string): { cycleStart: string; week: number } | null {
  const cur = parsePlanWeek(byWeek.get(week));
  if (cur) return { cycleStart: cur.cycleStart, week: cur.week };
  const prev = parsePlanWeek(byWeek.get(addDays(week, -7)));
  if (prev && prev.week < CYCLE_WEEKS) return { cycleStart: prev.cycleStart, week: prev.week + 1 };
  return null;
}

/**
 * Garante o ciclo de 4 semanas da semana atual: monta um ciclo novo se não há (ou se
 * o anterior acabou) e refaz as semanas que faltam se o perfil mudou ou se algum
 * exercício não existe mais. Semanas que já passaram não mudam.
 */
export async function ensurePlan(db: SQLiteDatabase, profile: ProfileRow, gp: GeneratorProfile): Promise<void> {
  const week = weekStart(localDate());
  const [from, to] = cycleWindow(week);
  const byWeek = latestByWeek(await db.getAllAsync<WeeklyPlanRow>(PLAN_ROWS_SQL, [from, to]));
  const key = profileKey(profile);
  const found = cycleOf(byWeek, week);
  const cycleStart = found?.cycleStart ?? week;
  const firstWeek = found?.week ?? 1;

  const weekStartOf = (n: number) => addDays(cycleStart, 7 * (n - 1));
  const ok = (n: number) => {
    const row = byWeek.get(weekStartOf(n));
    const w = parsePlanWeek(row);
    return !!row && row.profile_key === key && exists(w) && w!.cycleStart === cycleStart && w!.week === n;
  };
  // Da semana atual até o fim do ciclo: refaz a partir da primeira que estiver errada.
  let start = firstWeek;
  while (start <= CYCLE_WEEKS && ok(start)) start++;
  if (start > CYCLE_WEEKS) return;

  const days = Math.max(1, Math.min(7, profile.days_per_week));
  let avoid = await lastWorkoutExerciseIds(db);
  for (let n = start; n <= CYCLE_WEEKS; n++) {
    const workouts = generateWeek(gp, days, { avoidIds: avoid });
    // A semana seguinte evita os últimos treinos desta.
    avoid = workouts.slice(-2).flatMap(mainExerciseIds);
    const ws = weekStartOf(n);
    const values = {
      week_start: ws,
      profile_key: key,
      workouts: JSON.stringify({ cycleStart, week: n, workouts } satisfies PlanWeek),
    };
    const existing = byWeek.get(ws);
    if (existing) await updateRow(db, 'weekly_plans', existing.id, values);
    else await insertRow(db, 'weekly_plans', values);
  }
}

/** Já fez um treino do plano hoje? (vale o dia do calendário, não 24 horas.) */
export function didPlanToday(done: readonly { finished_at: string }[], today: string = localDate()): boolean {
  return done.some((d) => localDate(new Date(d.finished_at)) === today);
}

/** Semana (segunda) de um instante ISO. */
export const weekOfIso = (iso: string) => weekStart(localDate(new Date(iso)));



// ---------------------------------------------------------------- progressão

/** Histórico das séries dos treinos concluídos, por exercício (mais novo primeiro). */
export async function loadHistory(db: SQLiteDatabase): Promise<History> {
  const rows = await db.getAllAsync<LoggedSet & { session_id: string; exercise_id: string; finished_at: string }>(
    `SELECT sl.session_id, sl.exercise_id, sl.round, sl.reps, sl.seconds, sl.load_kg,
            sl.target_reps_min, sl.target_reps_max, sl.target_seconds, ws.finished_at
     FROM set_logs sl JOIN workout_sessions ws ON ws.id = sl.session_id
     WHERE sl.deleted_at IS NULL AND ws.deleted_at IS NULL AND ws.finished_at IS NOT NULL
     ORDER BY ws.finished_at DESC, sl.round`,
  );
  const history: History = new Map();
  const bySession = new Map<string, ExerciseSession>();
  for (const r of rows) {
    const key = `${r.exercise_id}|${r.session_id}`;
    let s = bySession.get(key);
    if (!s) {
      s = { exerciseId: r.exercise_id, finishedAt: r.finished_at, sets: [] };
      bySession.set(key, s);
      history.set(r.exercise_id, [...(history.get(r.exercise_id) ?? []), s]);
    }
    s.sets.push(r);
  }
  return history;
}

/** "Como foi?" do último treino, se foi na última semana. */
async function lastFeeling(db: SQLiteDatabase): Promise<Feeling | null> {
  const r = await db.getFirstAsync<{ feeling: Feeling | null; finished_at: string }>(
    `SELECT feeling, finished_at FROM workout_sessions
     WHERE deleted_at IS NULL AND finished_at IS NOT NULL ORDER BY finished_at DESC LIMIT 1`,
  );
  if (!r?.feeling) return null;
  return daysBetween(localDate(new Date(r.finished_at)), localDate()) <= 7 ? r.feeling : null;
}

/** Treino pronto para começar: aplica a progressão e o "Como foi?" do último treino. */
export async function prepareWorkout(db: SQLiteDatabase, workout: Workout, gp: GeneratorProfile): Promise<Workout> {
  return applyProgression(workout, await loadHistory(db), gp, await lastFeeling(db));
}
