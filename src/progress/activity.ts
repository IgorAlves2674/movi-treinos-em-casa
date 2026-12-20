/**
 * Atividade (estilo "check-in" de app de academia): dias treinados, sequência de
 * semanas e o calendário do mês.
 */
import { addDays, localDate, weekStart } from '@/lib/dates';

/** Todos os treinos concluídos (qualquer tipo). */
export const TRAINED_SQL = `SELECT finished_at FROM workout_sessions
  WHERE deleted_at IS NULL AND finished_at IS NOT NULL`;

/** Dias (AAAA-MM-DD, local) em que houve treino. */
export function trainedDays(rows: readonly { finished_at: string }[]): Set<string> {
  return new Set(rows.map((r) => localDate(new Date(r.finished_at))));
}

/**
 * Semanas seguidas com pelo menos um treino. A semana atual só conta se já teve
 * treino; se ainda não teve, a sequência vem da semana passada (ainda não quebrou).
 */
export function weekStreak(days: ReadonlySet<string>, today: string = localDate()): number {
  const weeks = new Set([...days].map((d) => weekStart(d)));
  let week = weekStart(today);
  if (!weeks.has(week)) week = addDays(week, -7);
  let n = 0;
  while (weeks.has(week)) {
    n++;
    week = addDays(week, -7);
  }
  return n;
}

/** Os 7 dias (segunda a domingo) da semana de `day`. */
export function weekDays(day: string = localDate()): string[] {
  const monday = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/**
 * Semanas do mês (segunda a domingo) para o calendário: cada dia é AAAA-MM-DD, ou
 * null fora do mês. `month` vai de 0 a 11.
 */
export function monthWeeks(year: number, month: number): (string | null)[][] {
  const first = localDate(new Date(year, month, 1, 12));
  const inMonth = (d: string) => Number(d.slice(5, 7)) - 1 === month && Number(d.slice(0, 4)) === year;
  const out: (string | null)[][] = [];
  for (let monday = weekStart(first); ; monday = addDays(monday, 7)) {
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    if (!days.some(inMonth)) break;
    out.push(days.map((d) => (inMonth(d) ? d : null)));
  }
  return out;
}
