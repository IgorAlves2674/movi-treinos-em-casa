/** Textos do treino usados na lista antes de começar e na lista dentro do player. */
import { fmt, strings } from '@/i18n';
import { formatDecimal } from '@/lib/dates';

import { blockSeconds, setsOf, type WorkoutBlock, type WorkoutItem } from './generator';

const s = strings.workout;

export function blockHeader(b: WorkoutBlock): { title: string; hint: string } {
  switch (b.kind) {
    case 'warmup':
      return { title: s.warmup, hint: fmt(s.warmupHint, { minutes: Math.round(blockSeconds(b) / 60) }) };
    case 'cooldown':
      return { title: s.cooldown, hint: s.cooldownHint };
    case 'sets':
      return { title: s.sets, hint: fmt(s.setsHint, { sets: b.sets, rest: b.restBetweenSetsS }) };
    case 'circuit':
      return {
        title: s.circuit,
        hint: fmt(b.restBetweenExercisesS > 0 ? s.circuitHint : s.circuitHintNoRest, {
          rounds: b.rounds,
          restEx: b.restBetweenExercisesS,
          restRound: b.restBetweenRoundsS,
        }),
      };
  }
}

export function prescriptionText(it: WorkoutItem, block: WorkoutBlock): string {
  const p = it.prescription;
  let text = p.kind === 'reps' ? fmt(s.reps, { min: p.min, max: p.max }) : fmt(s.seconds, { s: p.seconds });
  if (p.perSide) text += s.perSide;
  if (block.kind === 'sets' && it.extraSets) text += fmt(s.extraSets, { n: setsOf(block, it) });
  if (p.kind === 'reps' && p.loadKg) text += fmt(s.load, { kg: formatDecimal(p.loadKg) });
  return text;
}
