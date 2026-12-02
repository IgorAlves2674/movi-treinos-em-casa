import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CheckIcon, ChevronRightIcon, PlayIcon, PlusIcon } from '@/components/icons';
import { OptionsMenu } from '@/components/OptionsMenu';
import { getExercicio } from '@/content/exercises';
import type { BodyLog, MonthlyTestRow, WeeklyPlanRow } from '@/db/tables';
import { useLiveQuery } from '@/hooks/useLiveQuery';
import { fmt, formatLongDate, strings } from '@/i18n';
import { formatDecimal, localDate, weekStart } from '@/lib/dates';
import { daysUntilNextTest, latestBeaten, progressByExercise, SET_LOGS_SQL, type LogLite } from '@/progress/stats';
import { useProfile } from '@/profile/useProfile';
import { fonts, ink } from '@/theme';
import { setDraft } from '@/workout/draft';
import { generatorProfile } from '@/workout/fromProfile';
import { mainExerciseIds, type Workout } from '@/workout/generator';
import { ensureWeekPlan, parsePlan, PLAN_DONE_SQL, prepareWorkout, profileKey, WEEK_PLAN_SQL, weekStartIso } from '@/workout/plan';

const s = strings.home;

/**
 * Início (spec seção 3), no tema escuro preto e branco: semana, treino de hoje do
 * plano, treino avulso, peso, recorde e teste mensal.
 */
export default function HomeScreen() {
  const router = useRouter();
  const today = new Date();
  const { profile } = useProfile();
  const firstName = profile?.name.split(' ')[0];
  const weekIso = weekStartIso();

  const { rows: weights } = useLiveQuery<Pick<BodyLog, 'weight_kg'>>(
    `SELECT weight_kg FROM body_logs
     WHERE deleted_at IS NULL AND weight_kg IS NOT NULL
     ORDER BY logged_on DESC, updated_at DESC LIMIT 1`,
    [],
    ['body_logs'],
  );
  const lastWeight = weights[0]?.weight_kg;

  // Dias treinados nesta semana (qualquer treino).
  const { rows: weekSessions } = useLiveQuery<{ finished_at: string }>(
    `SELECT finished_at FROM workout_sessions WHERE deleted_at IS NULL AND finished_at IS NOT NULL AND finished_at >= ?`,
    [weekIso],
    ['workout_sessions'],
  );
  const trainedDays = useMemo(() => new Set(weekSessions.map((r) => localDate(new Date(r.finished_at)))), [weekSessions]);

  const { rows: logs } = useLiveQuery<LogLite>(SET_LOGS_SQL, [], ['workout_sessions', 'set_logs']);
  const lastRecord = useMemo(() => latestBeaten(progressByExercise(logs)), [logs]);

  const { rows: tests } = useLiveQuery<MonthlyTestRow>(
    'SELECT * FROM monthly_tests WHERE deleted_at IS NULL ORDER BY tested_on DESC LIMIT 1',
    [],
    ['monthly_tests'],
  );
  const testWait = daysUntilNextTest(tests[0]);

  const beaten = lastRecord?.beaten;
  const record =
    lastRecord && beaten
      ? fmt(
          lastRecord.metric === 'load'
            ? strings.progress.records.load
            : lastRecord.metric === 'seconds'
              ? strings.progress.records.seconds
              : strings.progress.records.reps,
          { value: lastRecord.metric === 'load' ? formatDecimal(beaten.at.value) : beaten.at.value },
        )
      : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Text style={styles.logo}>movi.</Text>
          <OptionsMenu />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.date}>{formatLongDate(today)}</Text>
          <Text style={styles.greeting} accessibilityRole="header">
            {firstName ? fmt(s.greeting, { name: firstName }) : s.greetingNoName}
          </Text>
        </View>

        <WeekStrip trained={trainedDays} />

        <TodayCard />

        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/treinos')}
          style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={styles.plusBox}>
            <PlusIcon color={ink.text} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.rowTitle}>{s.customWorkout}</Text>
            <Text style={styles.rowHint}>{s.customWorkoutHint}</Text>
          </View>
          <ChevronRightIcon color={ink.faint} />
        </Pressable>

        <View style={styles.statsRow}>
          <Pressable
            style={({ pressed }) => [styles.stat, { opacity: pressed ? 0.7 : 1 }]}
            onPress={() => router.navigate('/evolucao')}
            accessibilityRole="button"
          >
            <Text style={styles.overline}>{s.weight.toUpperCase()}</Text>
            {lastWeight != null ? (
              <Text style={styles.bigNumber}>
                {formatDecimal(lastWeight)}
                <Text style={styles.unit}> kg</Text>
              </Text>
            ) : (
              <>
                <Text style={styles.bigNumber}>{s.noData}</Text>
                <Text style={styles.rowHint}>{s.noWeightYet}</Text>
              </>
            )}
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.stat, { opacity: pressed ? 0.7 : 1 }]}
            onPress={() => router.navigate('/evolucao')}
            accessibilityRole="button"
          >
            <Text style={styles.overline}>{s.lastRecord.toUpperCase()}</Text>
            {lastRecord && record ? (
              <>
                <Text style={styles.recordName} numberOfLines={2}>
                  {getExercicio(lastRecord.exerciseId)?.nome}
                </Text>
                <Text style={styles.rowHint}>{record}</Text>
              </>
            ) : (
              <>
                <Text style={styles.bigNumber}>{s.noData}</Text>
                <Text style={styles.rowHint}>{logs.length > 0 ? s.noBeatenYet : s.noRecordYet}</Text>
              </>
            )}
          </Pressable>
        </View>

        {testWait === 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/teste-mensal')}
            style={({ pressed }) => [styles.row, styles.rowHighlight, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.rowTitle}>{s.testAvailable}</Text>
              <Text style={styles.rowHint}>{s.testAvailableHint}</Text>
            </View>
            <ChevronRightIcon color={ink.text} />
          </Pressable>
        ) : (
          <Text style={styles.footnote}>{testWait === 1 ? s.testInOne : fmt(s.testIn, { n: testWait })}</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Card "Treino de hoje": o próximo treino do plano da semana, com o número dele ao fundo. */
function TodayCard() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const week = weekStart(localDate());
  const { rows: planRows, loading } = useLiveQuery<WeeklyPlanRow>(WEEK_PLAN_SQL, [week], ['weekly_plans']);
  const { rows: done } = useLiveQuery<{ finished_at: string }>(PLAN_DONE_SQL, [weekStartIso()], ['workout_sessions']);
  const [opening, setOpening] = useState(false);
  const ensuringRef = useRef(false);

  const planRow = planRows[0];
  const workouts = useMemo(() => parsePlan(planRow), [planRow]);
  const key = profile ? profileKey(profile) : null;

  // Monta o plano da semana se não existe (ou se o perfil mudou).
  useEffect(() => {
    if (!profile || loading || ensuringRef.current) return;
    if (planRow && planRow.profile_key === key && workouts.length > 0) return;
    ensuringRef.current = true;
    ensureWeekPlan(db, profile, generatorProfile(profile)).finally(() => {
      ensuringRef.current = false;
    });
  }, [db, profile, loading, planRow, key, workouts.length]);

  const total = workouts.length;
  const doneCount = Math.min(done.length, total);
  const doneToday = done.some((d) => localDate(new Date(d.finished_at)) === localDate());
  const next: Workout | undefined = workouts[doneCount];

  async function open() {
    if (!profile || !next || opening) return;
    setOpening(true);
    try {
      const gp = generatorProfile(profile);
      setDraft({
        workout: await prepareWorkout(db, next, gp),
        minutes: profile.minutes_per_session,
        kind: 'plano',
        plan: { n: doneCount + 1, total },
      });
      router.push('/treino');
    } finally {
      setOpening(false);
    }
  }

  let title: string = s.todayWorkout;
  let text: string = s.weeklyPlanEmpty;
  if (total > 0 && !next) {
    title = s.weekDone;
    text = fmt(s.weekDoneHint, { total });
  } else if (next && doneToday) {
    title = s.doneToday;
    text = fmt(s.doneTodayHint, { n: doneCount + 1, total });
  } else if (next) {
    const names = mainExerciseIds(next)
      .slice(0, 3)
      .map((id) => getExercicio(id)?.nome)
      .filter(Boolean)
      .join(' · ');
    text = `${fmt(s.planSummary, { minutes: next.estimatedMinutes, count: mainExerciseIds(next).length })}\n${names}…`;
  }

  return (
    <View style={styles.todayCard}>
      {next && (
        <Text style={styles.ghost} numberOfLines={1} accessibilityElementsHidden importantForAccessibility="no">
          {String(doneCount + 1).padStart(2, '0')}
        </Text>
      )}
      <View style={{ gap: 8 }}>
        <Text style={styles.overline}>
          {next ? `${s.weeklyPlan} · ${fmt(s.planWorkout, { n: doneCount + 1, total }).toUpperCase()}` : s.weeklyPlan}
        </Text>
        <Text style={styles.todayTitle}>{title}</Text>
        <Text style={styles.todayText}>{text}</Text>
      </View>
      {next && !doneToday && (
        <Pressable
          accessibilityRole="button"
          onPress={open}
          disabled={opening}
          style={({ pressed }) => [styles.whiteBtn, { opacity: opening ? 0.5 : pressed ? 0.85 : 1 }]}
        >
          <PlayIcon color={ink.bg} />
          <Text style={styles.whiteBtnText}>{s.startWorkout}</Text>
        </Pressable>
      )}
      {next && doneToday && (
        <Pressable
          accessibilityRole="button"
          onPress={open}
          disabled={opening}
          style={({ pressed }) => [styles.outlineBtn, { opacity: opening ? 0.5 : pressed ? 0.7 : 1 }]}
        >
          <Text style={styles.outlineBtnText}>{s.doAhead}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Semana de segunda a domingo: dias treinados em branco com ✓ e hoje contornado. */
function WeekStrip({ trained }: { trained: ReadonlySet<string> }) {
  const todayStr = localDate();
  const monday = weekStart(todayStr);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${monday}T12:00:00`);
    d.setDate(d.getDate() + i);
    return localDate(d);
  });
  const count = days.filter((d) => trained.has(d)).length;
  return (
    <View style={styles.weekCard}>
      <View style={styles.weekHead}>
        <Text style={styles.overline}>{s.thisWeek.toUpperCase()}</Text>
        {count > 0 && (
          <Text style={styles.weekCount}>{count === 1 ? s.oneDayTrained : fmt(s.daysTrained, { n: count })}</Text>
        )}
      </View>
      <View style={styles.weekRow}>
        {strings.dates.weekInitialsMonFirst.map((initial, i) => {
          const day = days[i];
          const isToday = day === todayStr;
          const did = trained.has(day);
          return (
            <View key={i} style={styles.dayCol}>
              <View style={[styles.dayDot, did && styles.dayDone, isToday && !did && styles.dayToday]}>
                {did && <CheckIcon color={ink.bg} size={15} />}
              </View>
              <Text style={[styles.dayInitial, (isToday || did) && { color: ink.text }]}>
                {isToday ? strings.dates.today : initial}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.bg },
  content: { padding: 20, paddingBottom: 32, gap: 16 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontFamily: fonts.black, fontSize: 28, letterSpacing: -1, color: ink.text, includeFontPadding: false },
  date: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.5, color: ink.muted, textTransform: 'uppercase' },
  greeting: { fontFamily: fonts.black, fontSize: 36, lineHeight: 40, letterSpacing: -1.4, color: ink.text },
  overline: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.5, color: ink.muted },
  weekCard: { backgroundColor: ink.card, borderRadius: 18, padding: 16, gap: 14 },
  weekHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  weekCount: { fontFamily: fonts.semibold, fontSize: 12, color: ink.text },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCol: { alignItems: 'center', gap: 7, minWidth: 36 },
  dayDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: ink.cardActive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDone: { backgroundColor: ink.text },
  dayToday: { backgroundColor: 'transparent', borderWidth: 2, borderColor: ink.text },
  dayInitial: { fontFamily: fonts.semibold, fontSize: 11, color: ink.faint },
  todayCard: {
    backgroundColor: ink.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ink.border,
    padding: 20,
    gap: 18,
    overflow: 'hidden',
  },
  ghost: {
    position: 'absolute',
    right: -8,
    top: -26,
    fontFamily: fonts.black,
    fontSize: 120,
    letterSpacing: -7,
    color: ink.cardActive,
    includeFontPadding: false,
  },
  todayTitle: { fontFamily: fonts.black, fontSize: 28, lineHeight: 32, letterSpacing: -1, color: ink.text },
  todayText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: ink.muted },
  whiteBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: ink.text,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  whiteBtnText: { fontFamily: fonts.bold, fontSize: 16, color: ink.bg },
  outlineBtn: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: ink.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { fontFamily: fonts.semibold, fontSize: 15, color: ink.text },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: ink.card,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowHighlight: { borderWidth: 1, borderColor: ink.text },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 15, color: ink.text },
  rowHint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: ink.muted },
  plusBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: ink.cardActive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, backgroundColor: ink.card, borderRadius: 18, padding: 16, gap: 8 },
  bigNumber: { fontFamily: fonts.black, fontSize: 30, letterSpacing: -1, color: ink.text },
  unit: { fontFamily: fonts.semibold, fontSize: 14, letterSpacing: 0, color: ink.muted },
  recordName: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: ink.text },
  footnote: { fontFamily: fonts.regular, fontSize: 12, color: ink.faint, textAlign: 'center', marginTop: 4 },
});
