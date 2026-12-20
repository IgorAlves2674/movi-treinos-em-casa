import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, FlameIcon } from '@/components/icons';
import { useLiveQuery } from '@/hooks/useLiveQuery';
import { strings } from '@/i18n';
import { localDate } from '@/lib/dates';
import { monthWeeks, TRAINED_SQL, trainedDays, weekStreak } from '@/progress/activity';
import { fonts, ink } from '@/theme';

const s = strings.activity;

/** Minha atividade: semanas seguidas treinando e o calendário de cada mês. */
export default function ActivityScreen() {
  const { rows } = useLiveQuery<{ finished_at: string }>(TRAINED_SQL, [], ['workout_sessions']);
  const days = useMemo(() => trainedDays(rows), [rows]);
  const today = localDate();
  const streak = weekStreak(days, today);
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const weeks = monthWeeks(ym.y, ym.m);
  const monthCount = weeks.flat().filter((d) => d && days.has(d)).length;
  const isCurrentMonth = ym.y === Number(today.slice(0, 4)) && ym.m === Number(today.slice(5, 7)) - 1;
  const shift = (n: number) =>
    setYm(({ y, m }) => {
      const t = m + n;
      return { y: y + Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
    });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: s.title }} />

      <View style={styles.hero}>
        <View style={styles.heroRow}>
          <Text style={styles.heroNum}>{streak}</Text>
          <FlameIcon size={44} color={streak > 0 ? ink.text : ink.faint} />
        </View>
        <Text style={styles.heroLabel}>{streak === 1 ? s.streakLabelOne : s.streakLabel}</Text>
        <Text style={styles.heroHint}>{s.streakHint}</Text>
      </View>

      <View style={styles.monthBar}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.previous} onPress={() => shift(-1)} hitSlop={12}>
          <ChevronLeftIcon color={ink.text} />
        </Pressable>
        <Text style={styles.monthName}>
          {strings.dates.months[ym.m].replace(/^./, (c) => c.toUpperCase())} de {ym.y}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.next}
          onPress={() => shift(1)}
          disabled={isCurrentMonth}
          hitSlop={12}
          style={{ opacity: isCurrentMonth ? 0.25 : 1 }}
        >
          <ChevronRightIcon color={ink.text} size={22} />
        </Pressable>
      </View>

      <View style={styles.countRow}>
        <Text style={styles.countLabel}>{s.monthCount.toUpperCase()}</Text>
        <Text style={styles.countNum}>{monthCount}</Text>
      </View>

      <View style={{ gap: 8 }}>
        <View style={styles.weekRow}>
          {strings.dates.weekInitialsMonFirst.map((d, i) => (
            <Text key={i} style={styles.weekInitial}>
              {d}
            </Text>
          ))}
        </View>
        {weeks.map((week, wi) => {
          const active = week.some((d) => d && days.has(d));
          return (
            <View key={wi} style={[styles.weekPill, active && styles.weekPillOn]}>
              {week.map((d, i) => {
                if (!d) return <View key={i} style={styles.cell} />;
                const did = days.has(d);
                const isToday = d === today;
                const future = d > today;
                return (
                  <View
                    key={i}
                    style={[styles.cell, styles.day, did && styles.dayDone, isToday && !did && styles.dayToday]}
                    accessible
                    accessibilityLabel={`${Number(d.slice(8, 10))}${did ? ', treinou' : ''}`}
                  >
                    {did ? (
                      <CheckIcon color={ink.bg} size={14} />
                    ) : (
                      <Text style={[styles.dayText, future && { color: ink.faint }]}>{Number(d.slice(8, 10))}</Text>
                    )}
                  </View>
                );
              })}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.bg },
  content: { padding: 20, paddingBottom: 40, gap: 22 },
  hero: { backgroundColor: ink.card, borderRadius: 22, padding: 20, gap: 4 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroNum: { fontFamily: fonts.black, fontSize: 64, letterSpacing: -3, color: ink.text, includeFontPadding: false },
  heroLabel: { fontFamily: fonts.bold, fontSize: 16, color: ink.text },
  heroHint: { fontFamily: fonts.regular, fontSize: 12, color: ink.muted },
  monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  monthName: { fontFamily: fonts.bold, fontSize: 16, color: ink.text },
  countRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  countLabel: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.5, color: ink.muted },
  countNum: { fontFamily: fonts.black, fontSize: 22, color: ink.text },
  weekRow: { flexDirection: 'row', paddingHorizontal: 8 },
  weekInitial: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 11, color: ink.muted },
  weekPill: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ink.border,
  },
  weekPillOn: { borderColor: ink.text },
  cell: { flex: 1, height: 34, alignItems: 'center', justifyContent: 'center' },
  day: { borderRadius: 17, marginHorizontal: 2 },
  dayDone: { backgroundColor: ink.text },
  dayToday: { borderWidth: 2, borderColor: ink.text },
  dayText: { fontFamily: fonts.semibold, fontSize: 12, color: ink.text },
});
