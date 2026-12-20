import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CheckIcon, ChevronDownIcon, ChevronRightIcon, FlameIcon } from '@/components/icons';
import { OptionsMenu } from '@/components/OptionsMenu';
import type { MonthlyTestRow, WeeklyPlanRow } from '@/db/tables';
import { useLiveQuery } from '@/hooks/useLiveQuery';
import { fmt, formatLongDate, strings } from '@/i18n';
import { addDays, localDate, parseLocalDate, weekStart } from '@/lib/dates';
import { TRAINED_SQL, trainedDays, weekDays, weekStreak } from '@/progress/activity';
import { daysUntilNextTest } from '@/progress/stats';
import { useProfile } from '@/profile/useProfile';
import { fonts, ink } from '@/theme';
import { setDraft } from '@/workout/draft';
import { generatorProfile } from '@/workout/fromProfile';
import { mainExerciseIds, type Workout } from '@/workout/generator';
import {
  CYCLE_WEEKS,
  cycleOf,
  cycleWindow,
  dayStartIso,
  didPlanToday,
  ensurePlan,
  latestByWeek,
  parsePlanWeek,
  PLAN_DONE_SQL,
  PLAN_ROWS_SQL,
  prepareWorkout,
  profileKey,
  weekOfIso,
} from '@/workout/plan';

const s = strings.home;

/** "03/12" */
const dm = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
/** "qua, 03/12" */
const wdm = (iso: string) => {
  const d = localDate(new Date(iso));
  return `${strings.dates.weekdays[parseLocalDate(d).getDay()].slice(0, 3).toLowerCase()}, ${dm(d)}`;
};

/**
 * Início: sequência da semana (abre "Minha atividade"), o plano de 4 semanas em
 * semanas que abrem e fecham, e o teste mensal.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { profile } = useProfile();
  const firstName = profile?.name.split(' ')[0];

  const { rows: tests } = useLiveQuery<MonthlyTestRow>(
    'SELECT * FROM monthly_tests WHERE deleted_at IS NULL ORDER BY tested_on DESC LIMIT 1',
    [],
    ['monthly_tests'],
  );
  const testWait = daysUntilNextTest(tests[0]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Text style={styles.logo}>movi.</Text>
          <OptionsMenu />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.date}>{formatLongDate(new Date())}</Text>
          <Text style={styles.greeting} accessibilityRole="header">
            {firstName ? fmt(s.greeting, { name: firstName }) : s.greetingNoName}
          </Text>
        </View>

        <StreakCard onPress={() => router.push('/atividade')} />

        <PlanSection />

        {testWait === 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/teste-mensal')}
            style={({ pressed }) => [styles.testBtn, { opacity: pressed ? 0.85 : 1 }]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.testBtnTitle}>{s.testAvailable}</Text>
              <Text style={styles.testBtnHint}>{s.testAvailableHint}</Text>
            </View>
            <ChevronRightIcon color={ink.bg} />
          </Pressable>
        ) : (
          <View style={styles.testOff} accessible accessibilityLabel={`${s.testTitle}: ${testWait === 1 ? s.testInOne : fmt(s.testIn, { n: testWait })}`}>
            <Text style={styles.testOffTitle}>{s.testTitle}</Text>
            <Text style={styles.testOffHint}>{testWait === 1 ? s.testInOne : fmt(s.testIn, { n: testWait })}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Semana de segunda a domingo com os dias treinados e a sequência de semanas. Toque abre a atividade. */
function StreakCard({ onPress }: { onPress: () => void }) {
  const { rows } = useLiveQuery<{ finished_at: string }>(TRAINED_SQL, [], ['workout_sessions']);
  const days = useMemo(() => trainedDays(rows), [rows]);
  const today = localDate();
  const week = weekDays(today);
  const streak = weekStreak(days, today);
  const count = week.filter((d) => days.has(d)).length;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint={s.seeActivity}
      style={({ pressed }) => [styles.weekCard, { opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={styles.weekHead}>
        <View style={{ gap: 2 }}>
          <Text style={styles.overline}>{s.thisWeek.toUpperCase()}</Text>
          {count > 0 && <Text style={styles.weekCount}>{count === 1 ? s.oneDayTrained : fmt(s.daysTrained, { n: count })}</Text>}
        </View>
        <View style={styles.streak}>
          <Text style={styles.streakNum}>{streak}</Text>
          <FlameIcon size={22} color={streak > 0 ? ink.text : ink.faint} />
        </View>
      </View>
      <View style={styles.weekRow}>
        {strings.dates.weekInitialsMonFirst.map((initial, i) => {
          const day = week[i];
          const isToday = day === today;
          const did = days.has(day);
          return (
            <View key={i} style={styles.dayCol}>
              <Text style={[styles.dayInitial, (isToday || did) && { color: ink.text }]}>
                {isToday ? strings.dates.today : initial}
              </Text>
              <View style={[styles.dayDot, did && styles.dayDone, isToday && !did && styles.dayToday]}>
                {did ? <CheckIcon color={ink.bg} size={15} /> : <Text style={styles.dayNum}>{Number(day.slice(8, 10))}</Text>}
              </View>
            </View>
          );
        })}
      </View>
      <View style={styles.streakFoot}>
        <Text style={styles.streakText}>
          {streak === 0 ? s.streakZero : streak === 1 ? s.streakOne : fmt(s.streak, { n: streak })}
        </Text>
        <ChevronRightIcon color={ink.faint} />
      </View>
    </Pressable>
  );
}

type Status = 'done' | 'next' | 'locked' | 'missed';

/** O plano de 4 semanas: uma semana aberta por vez (começa na atual). */
function PlanSection() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const today = localDate();
  const thisWeek = weekStart(today);
  const [from, to] = cycleWindow(thisWeek);
  const { rows, loading } = useLiveQuery<WeeklyPlanRow>(PLAN_ROWS_SQL, [from, to], ['weekly_plans']);
  const { rows: done } = useLiveQuery<{ finished_at: string }>(PLAN_DONE_SQL, [dayStartIso(from)], ['workout_sessions']);
  const [openWeek, setOpenWeek] = useState<number | null>(null);
  const [opening, setOpening] = useState(false);
  const ensuringRef = useRef(false);

  const byWeek = useMemo(() => latestByWeek(rows), [rows]);
  const cycle = cycleOf(byWeek, thisWeek);
  const key = profile ? profileKey(profile) : null;
  const currentRow = byWeek.get(thisWeek);
  const current = parsePlanWeek(currentRow);

  // Monta (ou completa/refaz) o ciclo quando falta a semana atual ou o perfil mudou.
  useEffect(() => {
    if (!profile || loading || ensuringRef.current) return;
    if (current && currentRow?.profile_key === key) return;
    ensuringRef.current = true;
    ensurePlan(db, profile, generatorProfile(profile)).finally(() => {
      ensuringRef.current = false;
    });
  }, [db, profile, loading, current, currentRow, key]);

  // Treinos do plano feitos em cada semana (na ordem).
  const doneByWeek = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const d of done) {
      const w = weekOfIso(d.finished_at);
      m.set(w, [...(m.get(w) ?? []), d.finished_at]);
    }
    return m;
  }, [done]);
  const trainedToday = didPlanToday(done, today);

  if (!cycle || !current) {
    return (
      <View style={{ gap: 10 }}>
        <Text style={styles.overline}>{s.plan}</Text>
        <Text style={styles.muted}>{s.planEmpty}</Text>
      </View>
    );
  }

  const nowN = cycle.week;
  const shown = openWeek ?? nowN;
  const weekStartOf = (n: number) => addDays(cycle.cycleStart, 7 * (n - 1));

  async function open(n: number, i: number, workout: Workout, total: number, blocked?: string) {
    if (!profile || opening) return;
    setOpening(true);
    try {
      setDraft({
        workout: await prepareWorkout(db, workout, generatorProfile(profile)),
        minutes: profile.minutes_per_session,
        kind: 'plano',
        plan: { week: n, n: i + 1, total },
        blocked,
      });
      router.push('/treino');
    } finally {
      setOpening(false);
    }
  }

  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.overline}>{s.plan}</Text>
      {Array.from({ length: CYCLE_WEEKS }, (_, k) => k + 1).map((n) => {
        const ws = weekStartOf(n);
        const plan = parsePlanWeek(byWeek.get(ws));
        const workouts = plan?.workouts ?? [];
        const finished = (doneByWeek.get(ws) ?? []).slice(0, workouts.length);
        const when = n < nowN ? 'past' : n === nowN ? 'now' : 'future';
        const isOpen = shown === n;
        return (
          <View key={n} style={[styles.weekBox, isOpen && styles.weekBoxOpen]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setOpenWeek(isOpen ? 0 : n);
              }}
              style={({ pressed }) => [styles.weekHeader, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.weekTitle}>{fmt(s.week, { n })}</Text>
                  {when === 'now' && <Text style={styles.nowTag}>{s.weekNow.toUpperCase()}</Text>}
                </View>
                <Text style={styles.weekSub}>
                  {fmt(s.weekDates, { from: dm(ws), to: dm(addDays(ws, 6)) })}
                  {workouts.length > 0 && when !== 'future'
                    ? ` · ${fmt(s.weekProgress, { done: finished.length, total: workouts.length })}`
                    : ''}
                </Text>
              </View>
              <View style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}>
                <ChevronDownIcon color={ink.muted} />
              </View>
            </Pressable>

            {isOpen && (
              <View style={{ gap: 8 }}>
                {workouts.map((w, i) => {
                  const status: Status =
                    i < finished.length ? 'done' : when === 'past' ? 'missed' : when === 'now' && i === finished.length ? 'next' : 'locked';
                  const canStart = status === 'next' && !trainedToday;
                  const blocked =
                    status === 'done'
                      ? s.blockedDone
                      : status === 'missed'
                        ? s.blockedPast
                        : when === 'future'
                          ? fmt(s.blockedFuture, { n })
                          : status === 'locked'
                            ? fmt(s.blockedOrder, { n: finished.length + 1 })
                            : trainedToday
                              ? s.blockedToday
                              : undefined;
                  return (
                    <WorkoutRow
                      key={i}
                      n={i + 1}
                      workout={w}
                      status={status}
                      detail={
                        status === 'done'
                          ? fmt(s.doneOn, { date: wdm(finished[i]) })
                          : status === 'missed'
                            ? s.notDone
                            : fmt(s.planSummary, { minutes: w.estimatedMinutes, count: mainExerciseIds(w).length })
                      }
                      action={status === 'next' ? (canStart ? s.start : s.availableTomorrow) : undefined}
                      onPress={() => void open(n, i, w, workouts.length, blocked)}
                    />
                  );
                })}
                {when === 'future' && workouts.length > 0 && <Text style={styles.muted}>{fmt(s.weekStarts, { date: dm(ws) })}</Text>}
              </View>
            )}
          </View>
        );
      })}
      <Text style={styles.footnote}>{s.nextCycle}</Text>
    </View>
  );
}

function WorkoutRow({
  n,
  status,
  detail,
  action,
  onPress,
}: {
  n: number;
  workout: Workout;
  status: Status;
  detail: string;
  action?: string;
  onPress: () => void;
}) {
  const strong = status === 'next';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${fmt(s.workout, { n })}, ${detail}`}
      onPress={onPress}
      style={({ pressed }) => [styles.workoutRow, strong && styles.workoutRowNext, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={[styles.badge, status === 'done' && styles.badgeDone, strong && styles.badgeNext]}>
        {status === 'done' ? (
          <CheckIcon color={ink.bg} size={14} />
        ) : (
          <Text style={[styles.badgeText, strong && { color: ink.text }]}>{n}</Text>
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.workoutTitle, (status === 'locked' || status === 'missed') && { color: ink.muted }]}>
          {fmt(s.workout, { n })}
        </Text>
        <Text style={styles.workoutDetail}>{detail}</Text>
      </View>
      {action ? (
        <View style={[styles.pill, action !== s.start && styles.pillOff]}>
          <Text style={[styles.pillText, action !== s.start && { color: ink.muted }]}>{action}</Text>
        </View>
      ) : (
        <ChevronRightIcon color={ink.faint} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.bg },
  content: { padding: 20, paddingBottom: 32, gap: 20 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontFamily: fonts.black, fontSize: 28, letterSpacing: -1, color: ink.text, includeFontPadding: false },
  date: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.5, color: ink.muted, textTransform: 'uppercase' },
  greeting: { fontFamily: fonts.black, fontSize: 36, lineHeight: 40, letterSpacing: -1.4, color: ink.text },
  overline: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.5, color: ink.muted },
  muted: { fontFamily: fonts.regular, fontSize: 13, color: ink.muted },
  footnote: { fontFamily: fonts.regular, fontSize: 12, color: ink.faint, textAlign: 'center', marginTop: 2 },

  weekCard: { backgroundColor: ink.card, borderRadius: 20, padding: 16, gap: 14 },
  weekHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  weekCount: { fontFamily: fonts.semibold, fontSize: 12, color: ink.text },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  streakNum: { fontFamily: fonts.black, fontSize: 26, letterSpacing: -1, color: ink.text, includeFontPadding: false },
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
  dayNum: { fontFamily: fonts.semibold, fontSize: 12, color: ink.muted },
  dayInitial: { fontFamily: fonts.semibold, fontSize: 11, color: ink.faint },
  streakFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: ink.border,
    paddingTop: 12,
  },
  streakText: { fontFamily: fonts.semibold, fontSize: 13, color: ink.text },

  weekBox: { backgroundColor: ink.card, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 4 },
  weekBoxOpen: { paddingBottom: 14 },
  weekHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  weekTitle: { fontFamily: fonts.extrabold, fontSize: 17, letterSpacing: -0.4, color: ink.text },
  nowTag: {
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 1.2,
    color: ink.bg,
    backgroundColor: ink.text,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  weekSub: { fontFamily: fonts.regular, fontSize: 12, color: ink.muted },

  workoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    padding: 10,
    backgroundColor: ink.bg,
  },
  workoutRowNext: { borderWidth: 1, borderColor: ink.line },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: ink.cardActive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDone: { backgroundColor: ink.text },
  badgeNext: { backgroundColor: 'transparent', borderWidth: 2, borderColor: ink.text },
  badgeText: { fontFamily: fonts.bold, fontSize: 13, color: ink.muted },
  workoutTitle: { fontFamily: fonts.bold, fontSize: 15, color: ink.text },
  workoutDetail: { fontFamily: fonts.regular, fontSize: 12, color: ink.muted },
  pill: { backgroundColor: ink.text, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  pillOff: { backgroundColor: ink.cardActive },
  pillText: { fontFamily: fonts.bold, fontSize: 13, color: ink.bg },

  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: ink.text,
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  testBtnTitle: { fontFamily: fonts.bold, fontSize: 16, color: ink.bg },
  testBtnHint: { fontFamily: fonts.regular, fontSize: 12, color: '#3A3A3C' },
  testOff: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: ink.border,
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  testOffTitle: { fontFamily: fonts.semibold, fontSize: 15, color: ink.muted },
  testOffHint: { fontFamily: fonts.regular, fontSize: 13, color: ink.faint },
});
