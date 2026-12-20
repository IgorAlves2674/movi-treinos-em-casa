import { memo, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ExerciseFigure } from '@/components/ExerciseFigure';
import { CheckIcon, InfoIcon } from '@/components/icons';
import { getExercicio } from '@/content/exercises';
import { fmt, strings } from '@/i18n';
import { mmss } from '@/lib/dates';
import { fonts, ink, radius, spacing } from '@/theme';
import type { Workout, WorkoutBlock } from '@/workout/generator';
import { blockHeader, prescriptionText } from '@/workout/labels';
import type { Step } from '@/workout/session';

const s = strings.player;

/**
 * Lista do treino atrás do player (como a playlist atrás da música no Spotify):
 * o que já foi feito, o exercício de agora e os próximos.
 */
export function WorkoutQueue({
  workout,
  steps,
  index,
  elapsed,
  running,
  bottomSpace,
  onOpen,
  onInfo,
  onExit,
}: {
  workout: Workout;
  steps: Step[];
  index: number;
  elapsed: number;
  /** Algo contando agora (as barrinhas do exercício atual mexem). */
  running: boolean;
  /** Espaço livre embaixo para a barra do mini player. */
  bottomSpace: number;
  onOpen: () => void;
  onInfo: (exerciseId: string) => void;
  onExit: () => void;
}) {
  const total = useMemo(() => workout.blocks.reduce((n, b) => n + b.items.length, 0), [workout]);
  const position = useMemo(() => currentItemNumber(workout, steps, index), [workout, steps, index]);
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" onPress={onExit} hitSlop={10}>
          <Text style={styles.exit}>{s.exit}</Text>
        </Pressable>
        <Text style={styles.clock}>{mmss(elapsed)}</Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomSpace + spacing.xl }]}>
        <View style={{ gap: 4 }}>
          <Text style={styles.title}>{s.queueTitle}</Text>
          <Text style={styles.sub}>{fmt(s.queueProgress, { n: position, total })}</Text>
        </View>
        <QueueList workout={workout} steps={steps} index={index} running={running} onOpen={onOpen} onInfo={onInfo} />
      </ScrollView>
    </SafeAreaView>
  );
}

/** Passo de exercício que está na tela (no descanso, o próximo). */
function currentWorkIndex(steps: Step[], index: number): number {
  for (let i = index; i < steps.length; i++) if (steps[i].kind === 'work') return i;
  return -1;
}

function currentItemNumber(workout: Workout, steps: Step[], index: number): number {
  const cur = steps[currentWorkIndex(steps, index)];
  if (!cur || cur.kind !== 'work') return 1;
  let n = 0;
  for (let b = 0; b < cur.blockIndex; b++) n += workout.blocks[b].items.length;
  return n + cur.position;
}

const QueueList = memo(function QueueList({
  workout,
  steps,
  index,
  running,
  onOpen,
  onInfo,
}: {
  workout: Workout;
  steps: Step[];
  index: number;
  running: boolean;
  onOpen: () => void;
  onInfo: (exerciseId: string) => void;
}) {
  const cur = currentWorkIndex(steps, index);
  return (
    <>
      {workout.blocks.map((block, bi) => {
        const { title, hint } = blockHeader(block);
        return (
          <View key={bi} style={{ gap: spacing.sm }}>
            <View style={{ gap: 2 }}>
              <Text style={styles.blockTitle}>{title}</Text>
              <Text style={styles.blockHint}>{hint}</Text>
            </View>
            {block.items.map((it, ii) => {
              const mine = steps.flatMap((st, i) =>
                st.kind === 'work' && st.blockIndex === bi && st.position === ii + 1 ? [i] : [],
              );
              const isNow = mine.includes(cur);
              const done = !isNow && mine.every((i) => i < index);
              return (
                <QueueRow
                  key={`${it.exerciseId}-${ii}`}
                  exerciseId={it.exerciseId}
                  detail={isNow ? nowLabel(block, steps[cur]) : prescriptionText(it, block)}
                  state={isNow ? 'now' : done ? 'done' : 'next'}
                  running={isNow && running}
                  onPress={isNow ? onOpen : () => onInfo(it.exerciseId)}
                  onInfo={() => onInfo(it.exerciseId)}
                />
              );
            })}
          </View>
        );
      })}
    </>
  );
});

function nowLabel(block: WorkoutBlock, step: Step): string {
  if (step.kind !== 'work') return s.now;
  if (block.kind === 'sets') return fmt(s.setOf, { n: step.round, total: step.totalRounds });
  if (block.kind === 'circuit') return fmt(s.roundNow, { n: step.round, total: step.totalRounds });
  return s.now;
}

const QueueRow = memo(function QueueRow({
  exerciseId,
  detail,
  state,
  running,
  onPress,
  onInfo,
}: {
  exerciseId: string;
  detail: string;
  state: 'done' | 'now' | 'next';
  running: boolean;
  onPress: () => void;
  onInfo: () => void;
}) {
  const e = getExercicio(exerciseId);
  if (!e) return null;
  const now = state === 'now';
  return (
    // Dois botões lado a lado (linha e informações): botão dentro de botão não vale no navegador.
    <View style={[styles.row, now && styles.rowNow, state === 'done' && { opacity: 0.45 }]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${e.nome}, ${state === 'done' ? s.doneItem : detail}`}
        style={({ pressed }) => [styles.rowMain, { opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={styles.thumb}>
          <ExerciseFigure exercise={e} still />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {now && <Bars running={running} />}
            <Text style={[styles.name, now && { fontFamily: fonts.extrabold }]} numberOfLines={2}>
              {e.nome}
            </Text>
          </View>
          <Text style={[styles.detail, now && { color: ink.text }]}>{state === 'done' ? s.doneItem : detail}</Text>
        </View>
      </Pressable>
      {state === 'done' ? (
        <View style={styles.check}>
          <CheckIcon size={14} />
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={strings.workout.info} onPress={onInfo} hitSlop={10}>
          <InfoIcon color={ink.muted} />
        </Pressable>
      )}
    </View>
  );
});

/** Três barrinhas subindo e descendo, como o "tocando agora" do Spotify. */
function Bars({ running }: { running: boolean }) {
  const [vals] = useState(() => [0.5, 0.9, 0.65].map((v) => new Animated.Value(v)));
  useEffect(() => {
    if (!running) return;
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, {
            toValue: 1,
            duration: 300 + i * 90,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(v, {
            toValue: 0.3,
            duration: 300 + i * 90,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [running, vals]);
  return (
    <View style={styles.bars}>
      {vals.map((v, i) => (
        <Animated.View key={i} style={[styles.bar, { transform: [{ scaleY: v }] }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.bg },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  exit: { fontFamily: fonts.semibold, fontSize: 14, color: ink.danger },
  clock: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: ink.text,
    fontVariant: ['tabular-nums'],
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.xl,
  },
  title: {
    fontFamily: fonts.black,
    fontSize: 34,
    letterSpacing: -1.2,
    color: ink.text,
  },
  sub: { fontFamily: fonts.medium, fontSize: 14, color: ink.muted },
  blockTitle: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: ink.text,
  },
  blockHint: { fontFamily: fonts.regular, fontSize: 12, color: ink.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: 6,
    borderRadius: radius.md,
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowNow: { backgroundColor: ink.card },
  thumb: { width: 56, borderRadius: radius.sm, overflow: 'hidden' },
  name: {
    flexShrink: 1,
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: ink.text,
  },
  detail: { fontFamily: fonts.regular, fontSize: 13, color: ink.muted },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: ink.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 12 },
  bar: { width: 3, height: 12, borderRadius: 1, backgroundColor: ink.text },
});
