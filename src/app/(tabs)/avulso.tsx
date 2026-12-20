import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EquipmentIcon } from '@/components/icons';
import { EQUIPAMENTOS, type Equipamento } from '@/content/exercises/types';
import { fmt, strings } from '@/i18n';
import { buzz } from '@/lib/buzz';
import { useProfile } from '@/profile/useProfile';
import { fonts, ink, radius, spacing } from '@/theme';
import { setDraft } from '@/workout/draft';
import { generatorProfile, parseEquipment } from '@/workout/fromProfile';
import { generateWorkout, type GeneratorProfile } from '@/workout/generator';
import { prepareWorkout } from '@/workout/plan';
import { lastWorkoutExerciseIds } from '@/workout/session';

const s = strings.custom;
type Minutes = GeneratorProfile['minutes'];
const MINUTES: Minutes[] = [15, 30, 45, 60];
type Item = (typeof EQUIPAMENTOS)[number];

/** Última escolha do avulso, guardada só neste celular (o perfil não muda). */
const META_KEY = 'avulso_escolha';
type Saved = { minutes: Minutes; equipment: Equipamento[] };

/**
 * Treino avulso: a pessoa escolhe a duração e os equipamentos de hoje. Começa com
 * o que está no perfil (ou com a última escolha); o plano semanal não muda.
 */
export default function CustomWorkoutScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { profile } = useProfile();
  const gp = useMemo(() => (profile ? generatorProfile(profile) : null), [profile]);
  const [minutes, setMinutes] = useState<Minutes | null>(null);
  const [equipment, setEquipment] = useState<Equipamento[] | null>(null);
  const [building, setBuilding] = useState(false);

  useEffect(() => {
    db.getFirstAsync<{ value: string | null }>('SELECT value FROM app_meta WHERE key = ?', [META_KEY]).then((row) => {
      try {
        const saved = row?.value ? (JSON.parse(row.value) as Saved) : null;
        if (!saved) return;
        setMinutes((m) => m ?? saved.minutes);
        // Só equipamentos que o app ainda tem (esteira, bicicleta e elíptico saíram).
        setEquipment((e) => e ?? parseEquipment(JSON.stringify(saved.equipment)));
      } catch {
        // escolha guardada inválida: fica com o perfil
      }
    });
  }, [db]);

  const chosenMinutes = minutes ?? gp?.minutes ?? 30;
  const chosen = equipment ?? gp?.equipment ?? [];
  const toggle = (item: Item) => {
    buzz('select');
    setEquipment(chosen.includes(item) ? chosen.filter((x) => x !== item) : [...chosen, item]);
  };

  async function build() {
    if (!gp || building) return;
    setBuilding(true);
    try {
      const day: GeneratorProfile = { ...gp, minutes: chosenMinutes, equipment: chosen };
      // Evita repetir os exercícios do último treino feito (spec 7.2, passo 3).
      const avoidIds = await lastWorkoutExerciseIds(db);
      const workout = await prepareWorkout(db, generateWorkout(day, { avoidIds }), day);
      const saved: Saved = { minutes: chosenMinutes, equipment: chosen };
      await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [META_KEY, JSON.stringify(saved)]);
      setDraft({ workout, minutes: chosenMinutes, kind: 'avulso', equipment: chosen });
      router.push('/treino');
    } finally {
      setBuilding(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 4 }}>
          <Text style={styles.title}>{s.title}</Text>
          <Text style={styles.sub}>{s.subtitle}</Text>
        </View>

        <View style={{ gap: spacing.sm }}>
          <Text style={styles.overline}>{s.duration}</Text>
          <View style={styles.durations}>
            {MINUTES.map((m) => {
              const on = m === chosenMinutes;
              return (
                <Pressable
                  key={m}
                  onPress={() => {
                    buzz('select');
                    setMinutes(m);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${m} ${s.minutes}`}
                  style={({ pressed }) => [styles.duration, on && styles.on, pressed && { opacity: 0.8 }]}
                >
                  <Text style={[styles.durationNum, on && styles.onText]}>{m}</Text>
                  <Text style={[styles.durationUnit, on && styles.onMuted]}>{s.minutes}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: spacing.sm }}>
          <Text style={styles.overline}>{s.equipment}</Text>
          <View style={styles.always}>
            <Text style={styles.alwaysText}>{s.always}</Text>
          </View>
          <View style={styles.grid}>
            {EQUIPAMENTOS.map((item) => {
              const on = chosen.includes(item);
              return (
                <Pressable
                  key={item}
                  onPress={() => toggle(item)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={s.items[item]}
                  style={({ pressed }) => [styles.tile, on && styles.on, pressed && { opacity: 0.8 }]}
                >
                  <EquipmentIcon item={item} color={on ? ink.bg : ink.text} />
                  <Text style={[styles.tileText, on && styles.onText]} numberOfLines={2}>
                    {s.items[item]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.note}>{s.profileNote}</Text>
        </View>

        <Pressable
          onPress={build}
          disabled={!gp || building}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, (!gp || building) && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.buttonText}>{fmt(s.build, { n: chosenMinutes })}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.bg },
  content: { padding: spacing.xl, gap: spacing.xxl, paddingBottom: spacing.xxl * 2 },
  title: { fontFamily: fonts.black, fontSize: 34, letterSpacing: -1.2, color: ink.text },
  sub: { fontFamily: fonts.regular, fontSize: 14, color: ink.muted },
  overline: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: ink.muted },
  durations: { flexDirection: 'row', gap: spacing.sm },
  duration: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: radius.md, backgroundColor: ink.card },
  durationNum: { fontFamily: fonts.black, fontSize: 28, letterSpacing: -1, color: ink.text, includeFontPadding: false },
  durationUnit: { fontFamily: fonts.medium, fontSize: 12, color: ink.muted },
  on: { backgroundColor: ink.text },
  onText: { color: ink.bg },
  onMuted: { color: '#3A3A3C' },
  always: { borderWidth: 1, borderStyle: 'dashed', borderColor: ink.line, borderRadius: radius.md, padding: spacing.md },
  alwaysText: { fontFamily: fonts.regular, fontSize: 13, color: ink.muted, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '31.5%',
    flexGrow: 1,
    minHeight: 88,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    backgroundColor: ink.card,
  },
  tileText: { fontFamily: fonts.medium, fontSize: 12, color: ink.text, textAlign: 'center' },
  note: { fontFamily: fonts.regular, fontSize: 12, color: ink.faint },
  button: { backgroundColor: ink.text, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center' },
  buttonText: { fontFamily: fonts.bold, fontSize: 16, color: ink.bg },
});
