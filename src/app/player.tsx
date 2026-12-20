import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseFigure, hasIllustration } from '@/components/ExerciseFigure';
import { ExerciseInfoModal } from '@/components/ExerciseInfoModal';
import { ChevronDownIcon } from '@/components/icons';
import { MINI_HEIGHT, MiniPlayer, type MiniControl } from '@/components/player/MiniPlayer';
import { RestRing } from '@/components/player/RestRing';
import { WorkoutQueue } from '@/components/player/WorkoutQueue';
import { Stepper } from '@/components/Stepper';
import { ViewSelector } from '@/components/figure/ViewSelector';
import { ProgressBar } from '@/components/form';
import { Card, PrimaryButton, SecondaryButton, T } from '@/components/ui';
import { getExercicio } from '@/content/exercises';
import type { WorkoutSessionRow } from '@/db/tables';
import type { FigureView as View3D } from '@/figure/types';
import { useNow } from '@/hooks/useNow';
import { fmt, strings } from '@/i18n';
import { buzz } from '@/lib/buzz';
import { mmss } from '@/lib/dates';
import { colors, fonts, radius, spacing } from '@/theme';
import type { Prescription, Workout } from '@/workout/generator';
import {
  buildSteps,
  finishSession,
  isLogged,
  lastLoad,
  logSet,
  nextBlockStart,
  usesLoad,
  workSecondsOf,
  type Step,
  type WorkStep,
} from '@/workout/session';

const s = strings.player;

/** Vibração curta; no navegador não existe e é ignorada. */
/** Mantém a tela acesa durante o treino (só no celular; no navegador não há suporte). */
function useScreenAwake() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const tag = 'movi-player';
    activateKeepAwakeAsync(tag).catch(() => undefined);
    return () => {
      deactivateKeepAwake(tag).catch(() => undefined);
    };
  }, []);
}

/** Relógio que atualiza a cada `ms` (para cronômetro e contagens). */


function targetText(p: Prescription) {
  const w = strings.workout;
  const base = p.kind === 'reps' ? fmt(w.reps, { min: p.min, max: p.max }) : fmt(w.seconds, { s: p.seconds });
  return p.perSide ? base + w.perSide : base;
}

/**
 * Player do treino (spec seção 3): boneco aberto, seletor de vista, cronômetro,
 * contagem do descanso, próximo exercício e registro das séries (alvo preenchido).
 */
export default function PlayerScreen() {
  useScreenAwake();
  const db = useSQLiteContext();
  const router = useRouter();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const [session, setSession] = useState<{ startedAt: string; workout: Workout } | null | 'missing'>(null);

  useEffect(() => {
    db.getFirstAsync<WorkoutSessionRow>('SELECT * FROM workout_sessions WHERE id = ?', [sessionId ?? '']).then((row) =>
      setSession(row ? { startedAt: row.started_at, workout: JSON.parse(row.planned) as Workout } : 'missing'),
    );
  }, [db, sessionId]);

  if (session === null || session === 'missing') {
    return (
      <SafeAreaView style={styles.screen}>
        <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
        <T variant="body" color={colors.textSecondary} style={{ padding: spacing.xl }}>
          {session === null ? s.loading : s.notFound}
        </T>
      </SafeAreaView>
    );
  }
  return (
    <Player
      sessionId={sessionId!}
      startedAt={session.startedAt}
      workout={session.workout}
      onFinish={() => router.replace({ pathname: '/fim-treino', params: { sessionId: sessionId! } })}
    />
  );
}

function Player({
  sessionId,
  startedAt,
  workout,
  onFinish,
}: {
  sessionId: string;
  startedAt: string;
  workout: Workout;
  onFinish: () => void;
}) {
  const db = useSQLiteContext();
  const steps = useMemo(() => buildSteps(workout), [workout]);
  // Estado de cada passo, preparado ao entrar nele (ver `enter`).
  const [index, setIndex] = useState(0);
  const [endsAt, setEndsAt] = useState<number | null>(() => initial(steps[0]).endsAt);
  const [pausedLeft, setPausedLeft] = useState<number | null>(null);
  const [reps, setReps] = useState(() => initial(steps[0]).reps);
  const [load, setLoad] = useState<number | null>(null);
  const [view, setView] = useState<View3D>(() => initial(steps[0]).view);
  const [confirmExit, setConfirmExit] = useState(false);
  const [infoId, setInfoId] = useState<string | null>(null);
  const step = steps[index];

  // Player aberto (tela cheia) ou minimizado (lista do treino + barra embaixo), como no Spotify.
  // pos: 0 = aberto, 1 = minimizado. Arrastar para baixo (com a tela no topo) minimiza.
  const { height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(true);
  const [pos] = useState(() => new Animated.Value(0));
  const translateY = useMemo(() => pos.interpolate({ inputRange: [0, 1], outputRange: [0, screenH] }), [pos, screenH]);
  const miniOpacity = useMemo(() => pos.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0, 0, 1] }), [pos]);
  // Lista rolada até o topo? Só aí arrastar para baixo minimiza (senão, rola).
  const atTopRef = useRef(true);
  const setPlayerOpen = useCallback(
    (o: boolean) => {
      setOpen(o);
      Animated.spring(pos, { toValue: o ? 0 : 1, useNativeDriver: false, bounciness: 0, speed: 18 }).start();
    },
    [pos],
  );
  const pan = useMemo(
    () =>
      // As funções só rodam durante o gesto (não na renderização), então ler o ref aqui é seguro.
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => atTopRef.current && g.dy > 10 && g.dy > Math.abs(g.dx) * 1.5,
        onPanResponderMove: (_, g) => pos.setValue(Math.max(0, g.dy) / screenH),
        onPanResponderRelease: (_, g) => setPlayerOpen(!(g.dy > screenH * 0.2 || g.vy > 0.8)),
        onPanResponderTerminate: () => setPlayerOpen(true),
      }),
    [pos, screenH, setPlayerOpen],
  );

  // Botão "voltar" do Android: minimiza o player; na lista, pergunta se quer encerrar.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (open) setPlayerOpen(false);
      else setConfirmExit(true);
      return true;
    });
    return () => sub.remove();
  }, [open, setPlayerOpen]);
  const now = useNow();
  const firedRef = useRef(-1);
  const sideRef = useRef(-1);
  const busyRef = useRef(false);

  const total = step ? (step.kind === 'rest' ? step.seconds : workSecondsOf(step.prescription)) : 0;
  const remaining = endsAt !== null ? (endsAt - now) / 1000 : (pausedLeft ?? total);
  const running = endsAt !== null;

  /** Entra no passo `i`: metas preenchidas e contagem (que começa sozinha no descanso e no aquecimento/alongamento). */
  const enter = useCallback(
    (i: number) => {
      const init = initial(steps[i]);
      setIndex(i);
      setEndsAt(init.endsAt);
      setPausedLeft(null);
      setReps(init.reps);
      setView(init.view);
      setLoad(null);
    },
    [steps],
  );

  // Carga já preenchida com a última usada neste exercício.
  useEffect(() => {
    const st = steps[index];
    if (!st || !isLogged(st)) return;
    const e = getExercicio(st.exerciseId);
    if (!e || !usesLoad(e)) return;
    let cancelled = false;
    // A carga já usada neste treino; senão a sugerida pela progressão; senão a última usada.
    const suggested = st.prescription.kind === 'reps' ? st.prescription.loadKg : undefined;
    lastLoad(db, st.exerciseId, sessionId).then(async (inSession) => {
      if (inSession !== null || suggested !== undefined) return inSession ?? suggested ?? null;
      return lastLoad(db, st.exerciseId);
    }).then((kg) => {
      if (!cancelled) setLoad(kg);
    });
    return () => {
      cancelled = true;
    };
  }, [db, steps, index, sessionId]);

  const goTo = useCallback(
    async (next: number) => {
      if (next >= steps.length) {
        await finishSession(db, sessionId, startedAt);
        onFinish();
        return;
      }
      enter(next);
    },
    [db, sessionId, startedAt, onFinish, steps.length, enter],
  );

  /** Conclui o passo atual (registrando a série, se for da parte principal). */
  const complete = useCallback(
    async (secondsDone?: number) => {
      if (!step || busyRef.current) return;
      busyRef.current = true;
      try {
        if (isLogged(step)) {
          const p = step.prescription;
          await logSet(db, sessionId, step, {
            reps: p.kind === 'reps' ? reps : null,
            seconds: p.kind === 'time' ? Math.round(secondsDone ?? p.seconds) : null,
            loadKg: load,
          });
        }
        await goTo(index + 1);
      } finally {
        busyRef.current = false;
      }
    },
    [step, db, sessionId, reps, load, goTo, index],
  );

  // Fim da contagem: vibra e segue (descanso → próximo; exercício por tempo → registra).
  // Roda fora do efeito (setTimeout) para não atualizar estado durante a renderização.
  useEffect(() => {
    if (!step || endsAt === null || remaining > 0 || firedRef.current === index) return;
    firedRef.current = index;
    // Sem cancelar na limpeza: o efeito roda de novo a cada tique do relógio, e o
    // firedRef já garante que isto acontece uma vez só por passo.
    setTimeout(() => {
      buzz('done');
      if (step.kind === 'rest') void goTo(index + 1);
      else void complete(step.prescription.kind === 'time' ? step.prescription.seconds : undefined);
    }, 0);
  }, [remaining, endsAt, step, index, goTo, complete]);

  // Exercício por tempo "por lado": aviso na metade para trocar.
  const halfway = step?.kind === 'work' && step.prescription.kind === 'time' && step.prescription.perSide;
  const switchSide = halfway && running && remaining <= total / 2;
  useEffect(() => {
    if (switchSide && sideRef.current !== index) {
      sideRef.current = index;
      buzz('tick');
    }
  }, [switchSide, index]);

  if (!step) return null;

  const elapsed = (now - Date.parse(startedAt)) / 1000;
  const upcoming = steps.slice(index + 1).find((x): x is WorkStep => x.kind === 'work');
  const shownId = step.kind === 'rest' ? upcoming?.exerciseId : step.exerciseId;
  const shown = shownId ? getExercicio(shownId) : undefined;
  const blockKind = step.kind === 'work' ? step.blockKind : workout.blocks[step.blockIndex].kind;
  const canSkipBlock = blockKind === 'warmup' || blockKind === 'cooldown';

  const pause = () => {
    setPausedLeft(Math.max(0, remaining));
    setEndsAt(null);
  };
  const resume = () => setEndsAt(Date.now() + Math.max(0, remaining) * 1000);

  // Barra do mini player: o que está acontecendo agora e um botão de controle.
  const isTimed = step.kind === 'rest' || step.prescription.kind === 'time';
  const notStarted = step.kind === 'work' && !running && pausedLeft === null;
  const control: MiniControl =
    step.kind === 'rest' ? 'skip' : step.prescription.kind !== 'time' ? null : running ? 'pause' : 'play';
  const onControl = () => {
    if (control === 'skip') void goTo(index + 1);
    else if (control === 'pause') pause();
    else if (notStarted) setEndsAt(Date.now() + total * 1000);
    else resume();
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <WorkoutQueue
        workout={workout}
        steps={steps}
        index={index}
        elapsed={elapsed}
        running={running}
        bottomSpace={MINI_HEIGHT + insets.bottom + 8}
        onOpen={() => setPlayerOpen(true)}
        onInfo={setInfoId}
        onExit={() => setConfirmExit(true)}
      />
      <Animated.View
        style={[styles.mini, { bottom: insets.bottom + 8, opacity: miniOpacity }]}
        pointerEvents={open ? 'none' : 'auto'}
      >
        <MiniPlayer
          exercise={shown}
          title={step.kind === 'rest' ? s.rest : (shown?.nome ?? '')}
          subtitle={step.kind === 'rest' ? `${s.upNext}: ${shown?.nome ?? ''}` : stepLabel(step)}
          time={isTimed && !notStarted ? mmss(Math.max(0, remaining)) : undefined}
          progress={index / steps.length}
          control={control}
          onControl={onControl}
          onOpen={() => setPlayerOpen(true)}
        />
      </Animated.View>

      <Animated.View
        style={[StyleSheet.absoluteFill, { transform: [{ translateY }] }]}
        pointerEvents={open ? 'auto' : 'none'}
        {...pan.panHandlers}
      >
        <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={s.minimize}
              onPress={() => setPlayerOpen(false)}
              hitSlop={10}
            >
              <ChevronDownIcon />
            </Pressable>
            <View style={{ flex: 1 }}>
              <ProgressBar value={index / steps.length} />
            </View>
            <T variant="label" style={{ fontVariant: ['tabular-nums'] }}>
              {mmss(elapsed)}
            </T>
          </View>

          <ScrollView
            contentContainerStyle={[styles.content, step.kind === 'rest' && styles.contentRest]}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={(e) => {
              atTopRef.current = e.nativeEvent.contentOffset.y <= 0;
            }}
          >
            {/* No descanso, sem imagem: o anel da contagem ocupa o lugar (ver RestPanel). */}
            {shown && step.kind !== 'rest' && (
              <View style={{ gap: spacing.sm }}>
                <ExerciseFigure exercise={shown} view={shown.vistas.includes(view) ? view : shown.vistas[0]} />
                {!hasIllustration(shown.id) && (
                  <ViewSelector views={shown.vistas} value={shown.vistas.includes(view) ? view : shown.vistas[0]} onChange={setView} />
                )}
              </View>
            )}

            {step.kind === 'rest' ? (
              <RestPanel
                step={step}
                remaining={remaining}
                nextName={shown?.nome}
                onSkip={() => void goTo(index + 1)}
                onAdd={() => setEndsAt((e) => (e ?? Date.now()) + 15000)}
              />
            ) : (
              <WorkPanel
                step={step}
                name={shown?.nome ?? ''}
                remaining={remaining}
                total={total}
                running={running}
                paused={pausedLeft !== null}
                switchSide={!!switchSide}
                reps={reps}
                setReps={setReps}
                load={shown && usesLoad(shown) && isLogged(step) ? load : undefined}
                setLoad={setLoad}
                onStart={() => setEndsAt(Date.now() + total * 1000)}
                onPause={pause}
                onResume={resume}
                onDone={() =>
                  void complete(
                    step.prescription.kind === 'time'
                      ? (total - Math.max(0, remaining)) / (step.prescription.perSide ? 2 : 1)
                      : undefined,
                  )
                }
              />
            )}

            {step.kind === 'work' && upcoming && (
              <T variant="caption" color={colors.textSecondary} style={styles.center}>
                {s.next}:{' '}
                {upcoming.exerciseId === step.exerciseId && upcoming.blockKind === 'sets'
                  ? fmt(s.setOf, { n: upcoming.round, total: upcoming.totalRounds }).toLowerCase()
                  : getExercicio(upcoming.exerciseId)?.nome}
              </T>
            )}
            {canSkipBlock && (
              <SecondaryButton
                label={blockKind === 'warmup' ? s.skipWarmup : s.skipCooldown}
                onPress={() => void goTo(nextBlockStart(steps, index))}
              />
            )}
            <Pressable accessibilityRole="button" onPress={() => setConfirmExit(true)} hitSlop={10} style={styles.exitLink}>
              <T variant="label" color={colors.danger}>
                {s.exitWorkout}
              </T>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </Animated.View>

      <Modal visible={confirmExit} transparent animationType="fade" onRequestClose={() => setConfirmExit(false)}>
        <View style={styles.backdrop}>
          <Card style={styles.dialog}>
            <T variant="h2">{s.exitTitle}</T>
            <T variant="body" color={colors.textSecondary}>
              {s.exitText}
            </T>
            <PrimaryButton
              label={s.exitConfirm}
              onPress={async () => {
                setConfirmExit(false);
                await finishSession(db, sessionId, startedAt);
                onFinish();
              }}
            />
            <SecondaryButton label={s.exitCancel} onPress={() => setConfirmExit(false)} />
          </Card>
        </View>
      </Modal>
      <ExerciseInfoModal exerciseId={infoId} onClose={() => setInfoId(null)} />
    </View>
  );
}

/** Valores iniciais de um passo. */
function initial(step: Step | undefined): { endsAt: number | null; reps: number; view: View3D } {
  if (!step) return { endsAt: null, reps: 0, view: 'lateral' };
  if (step.kind === 'rest') return { endsAt: Date.now() + step.seconds * 1000, reps: 0, view: 'lateral' };
  const p = step.prescription;
  const view = getExercicio(step.exerciseId)?.vistas[0] ?? 'lateral';
  // Aquecimento e alongamento começam sozinhos; na parte principal a pessoa toca em "Iniciar".
  const endsAt = p.kind === 'time' && !isLogged(step) ? Date.now() + workSecondsOf(p) * 1000 : null;
  return { endsAt, reps: p.kind === 'reps' ? p.max : 0, view };
}

function stepLabel(step: WorkStep): string {
  if (step.blockKind === 'warmup') return s.warmup;
  if (step.blockKind === 'cooldown') return s.cooldown;
  if (step.blockKind === 'sets') return fmt(s.setOf, { n: step.round, total: step.totalRounds });
  return fmt(s.roundOf, { n: step.round, total: step.totalRounds, pos: step.position, size: step.blockSize });
}

function WorkPanel(props: {
  step: WorkStep;
  name: string;
  remaining: number;
  total: number;
  running: boolean;
  paused: boolean;
  switchSide: boolean;
  reps: number;
  setReps: (n: number) => void;
  load: number | null | undefined;
  setLoad: (n: number | null) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onDone: () => void;
}) {
  const { step, name } = props;
  const p = step.prescription;
  const logged = isLogged(step);
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: 2 }}>
        <T variant="overline" color={colors.primary}>
          {stepLabel(step).toUpperCase()}
        </T>
        <T variant="h1">{name}</T>
        <T variant="body" color={colors.textSecondary}>
          {fmt(s.target, { target: targetText(p) })}
        </T>
      </View>

      {p.kind === 'time' ? (
        <View style={styles.timerBox}>
          <T style={styles.bigTimer}>{mmss(props.remaining)}</T>
          {props.switchSide && (
            <T variant="label" color={colors.primary}>
              {s.switchSide}
            </T>
          )}
        </View>
      ) : (
        <Stepper label={s.reps} value={props.reps} onChange={props.setReps} min={0} max={200} step={1} />
      )}
      {props.load !== undefined && (
        <Stepper
          label={s.load}
          value={props.load}
          onChange={props.setLoad}
          min={0}
          max={400}
          step={1}
          emptyLabel={s.noLoad}
        />
      )}

      {p.kind === 'time' && logged && !props.running && !props.paused ? (
        <PrimaryButton label={s.start} onPress={props.onStart} />
      ) : (
        <PrimaryButton label={p.kind === 'reps' ? (logged ? s.done : s.nextStep) : s.doneTimed} onPress={props.onDone} />
      )}
      {p.kind === 'time' && (props.running || props.paused) && (
        <SecondaryButton label={props.running ? s.pause : s.resume} onPress={props.running ? props.onPause : props.onResume} />
      )}
    </View>
  );
}

function RestPanel({
  step,
  remaining,
  nextName,
  onSkip,
  onAdd,
}: {
  step: Extract<Step, { kind: 'rest' }>;
  remaining: number;
  nextName?: string;
  onSkip: () => void;
  onAdd: () => void;
}) {
  const title = step.reason === 'sets' ? s.restBetweenSets : step.reason === 'round' ? s.restBetweenRounds : s.restBetweenExercises;
  return (
    <View style={{ gap: spacing.md }}>
      <RestRing remaining={remaining} total={step.seconds} label={s.rest} />
      <View style={{ gap: 4, alignItems: 'center' }}>
        <T variant="overline" color={colors.primary}>
          {title.toUpperCase()}
        </T>
        {nextName && (
          <T variant="body" color={colors.textSecondary} style={styles.center}>
            {s.upNext}: <T variant="label">{nextName}</T>
          </T>
        )}
      </View>
      <View style={styles.row}>
        <SecondaryButton label={s.addRest} onPress={onAdd} style={{ flex: 1 }} />
        <PrimaryButton label={s.skipRest} onPress={onSkip} style={{ flex: 2 }} />
      </View>
    </View>
  );
}


const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  content: { padding: spacing.xl, paddingTop: spacing.sm, gap: spacing.lg },
  center: { textAlign: 'center' },
  // Descanso: anel e botões no meio da tela.
  contentRest: { flexGrow: 1, justifyContent: 'center' },
  mini: { position: 'absolute', left: 8, right: 8 },
  exitLink: { alignSelf: 'center', paddingVertical: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  timerBox: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  bigTimer: { fontFamily: fonts.bold, fontSize: 56, color: colors.text, fontVariant: ['tabular-nums'] },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: spacing.xl },
  dialog: { gap: spacing.md, padding: spacing.xl },
});
