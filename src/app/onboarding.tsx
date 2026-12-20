import { Redirect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChevronLeftIcon } from '@/components/icons';
import { DarkField, Dots, Heading, MainButton, Option, Overline, Slide } from '@/components/onboarding/kit';
import { Wheel } from '@/components/onboarding/Wheel';
import type { Equipamento } from '@/content/exercises/types';
import type { Goal, Level, Sex } from '@/db/tables';
import { fmt, strings } from '@/i18n';
import { buzz } from '@/lib/buzz';
import {
  ageOf,
  daysInMonth,
  EMPTY_ANSWERS,
  formatBirthDate,
  isBirthDateValid,
  isStepValid,
  isUnderage,
  isValidName,
  LIMITS,
  parseBirthDate,
  parseNumber,
  saveOnboarding,
  type OnboardingAnswers,
  type Ymd,
} from '@/profile/onboarding';
import { rangeError } from '@/profile/ProfileForms';
import { useProfile } from '@/profile/useProfile';
import { fonts, ink } from '@/theme';

const s = strings.onboarding;

/**
 * Telas do onboarding, uma pergunta por tela (spec seção 4). As perguntas são as
 * mesmas do Perfil; "Seus dados" foi dividido em data de nascimento, peso e altura (roletas) e sexo.
 */
const SCREENS = [
  'welcome',
  'name',
  'birth',
  'body',
  'sex',
  'goal',
  'level',
  'routine',
  'restrictions',
  'equipment',
  'consent',
] as const;
type ScreenId = (typeof SCREENS)[number];

/** Telas com roleta não rolam (a roleta já rola). */
const FIXED: ScreenId[] = ['welcome', 'birth', 'body'];

function canContinue(screen: ScreenId, a: OnboardingAnswers): boolean {
  switch (screen) {
    case 'welcome':
      return true;
    case 'sex':
      return a.sex !== null;
    case 'birth':
      return isBirthDateValid(a);
    case 'body':
      return isStepValid('data', a);
    default:
      return isStepValid(screen, a);
  }
}

/** As roletas começam num valor comum; a pessoa ajusta. */
const START: OnboardingAnswers = {
  ...EMPTY_ANSWERS,
  birthDate: formatBirthDate({ y: new Date().getFullYear() - 30, m: 1, d: 1 }),
  weight: '70',
  height: '170',
};

/**
 * Onboarding no tema escuro, preto e branco. Nada é gravado até a última tela
 * (ciência + consentimento dos dados de saúde).
 */
export default function OnboardingScreen() {
  const db = useSQLiteContext();
  const { profile } = useProfile();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<OnboardingAnswers>(START);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const savingRef = useRef(false);

  const current = SCREENS[step];
  const valid = canContinue(current, answers);
  const isLast = step === SCREENS.length - 1;
  const set = (patch: Partial<OnboardingAnswers>) => setAnswers((prev) => ({ ...prev, ...patch }));

  const goTo = (n: number) => {
    setDir(n > step ? 1 : -1);
    setStep(n);
  };

  // Botão "voltar" do Android volta uma tela do onboarding.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      setDir(-1);
      setStep(step - 1);
      return true;
    });
    return () => sub.remove();
  }, [step]);

  // Perfil salvo (agora ou antes): segue para o app.
  if (profile) return <Redirect href="/" />;

  async function next() {
    // savingRef (e não só o estado) evita gravar duas vezes num toque duplo rápido.
    if (!valid || savingRef.current) return;
    if (!isLast) return goTo(step + 1);
    savingRef.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      await saveOnboarding(db, answers);
      buzz('done');
    } catch {
      savingRef.current = false;
      setSaveError(true);
      setSaving(false);
    }
  }

  const content = (
    <>
      {current === 'welcome' && <Welcome />}
      {current === 'name' && <NameScreen a={answers} set={set} onSubmit={next} n={step} />}
      {current === 'birth' && <BirthScreen a={answers} set={set} n={step} />}
      {current === 'body' && <BodyScreen a={answers} set={set} n={step} />}
      {current === 'sex' && <SexScreen a={answers} set={set} n={step} />}
      {current === 'goal' && <GoalScreen a={answers} set={set} n={step} />}
      {current === 'level' && <LevelScreen a={answers} set={set} n={step} />}
      {current === 'routine' && <RoutineScreen a={answers} set={set} n={step} />}
      {current === 'restrictions' && <RestrictionsScreen a={answers} set={set} n={step} />}
      {current === 'equipment' && <EquipmentScreen a={answers} set={set} n={step} />}
      {current === 'consent' && <ConsentScreen a={answers} set={set} n={step} />}
    </>
  );

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.header}>
            {step > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={s.back}
                onPress={() => goTo(step - 1)}
                hitSlop={12}
                style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}
              >
                <ChevronLeftIcon color={ink.text} />
              </Pressable>
            )}
          </View>

          <Slide key={step} dir={dir}>
            {FIXED.includes(current) ? (
              <View style={styles.fixed}>{content}</View>
            ) : (
              <ScrollView
                contentContainerStyle={styles.scroll}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {content}
              </ScrollView>
            )}
          </Slide>

          <View style={styles.footer}>
            <Dots count={SCREENS.length} index={step} />
            {isLast && !valid && <Text style={styles.note}>{s.consent.required}</Text>}
            {saveError && <Text style={[styles.note, { color: ink.danger }]}>{s.saveError}</Text>}
            <MainButton
              label={saving ? s.saving : step === 0 ? s.welcome.start : isLast ? s.finish : s.next}
              onPress={next}
              disabled={!valid || saving}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

type Props = { a: OnboardingAnswers; set: (patch: Partial<OnboardingAnswers>) => void; n: number };

/** Abertura: a marca, a frase e uma "semana de treinos" que sobe ao aparecer. */
function Welcome() {
  const w = s.welcome;
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: 44 }}>
      <View style={{ gap: 14 }}>
        <Text style={styles.brand}>movi.</Text>
        <Text style={styles.tagline}>
          {w.line1} <Text style={{ color: ink.faint }}>{w.line2}</Text>
        </Text>
      </View>
      <WeekBars days={w.weekDays} />
    </View>
  );
}

const BARS = [0.42, 0.7, 0.3, 0.88, 0.55, 1, 0.62];
const BAR_TONES = ['#2C2C2E', '#8E8E93', '#1C1C1E', '#E5E5EA', '#48484A', '#FFFFFF', '#636366'];

function WeekBars({ days }: { days: readonly string[] }) {
  const [grow] = useState(() => BARS.map(() => new Animated.Value(0)));
  useEffect(() => {
    Animated.stagger(
      70,
      grow.map((v) =>
        Animated.timing(v, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ),
    ).start();
  }, [grow]);
  return (
    <View style={{ gap: 10 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.bars}>
        {BARS.map((h, i) => (
          <View key={i} style={styles.barSlot}>
            <Animated.View
              style={[
                styles.bar,
                { height: `${h * 100}%`, backgroundColor: BAR_TONES[i] },
                { transformOrigin: 'bottom', transform: [{ scaleY: grow[i] }] },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.barLabels}>
        {days.map((d, i) => (
          <Text key={i} style={styles.barLabel}>
            {d}
          </Text>
        ))}
      </View>
    </View>
  );
}

function NameScreen({ a, set, n, onSubmit }: Props & { onSubmit: () => void }) {
  return (
    <>
      <Heading number={n} title={s.name.subtitle} />
      <DarkField
        big
        label={s.name.label}
        value={a.name}
        onChangeText={(name) => set({ name })}
        placeholder={s.name.placeholder}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={40}
        returnKeyType="next"
        onSubmitEditing={onSubmit}
        error={a.name.trim() && !isValidName(a.name) ? s.name.invalid : null}
        autoFocus
      />
    </>
  );
}

function BirthScreen({ a, set, n }: Props) {
  const b = s.birth;
  const thisYear = new Date().getFullYear();
  const date = parseBirthDate(a.birthDate) ?? { y: thisYear - 30, m: 1, d: 1 };
  const maxDay = daysInMonth(date.y, date.m);
  // Mudou o mês/ano e o dia não existe mais (ex.: 31 -> fevereiro): vai para o último dia.
  const change = (patch: Partial<Ymd>) => {
    const next = { ...date, ...patch };
    set({ birthDate: formatBirthDate({ ...next, d: Math.min(next.d, daysInMonth(next.y, next.m)) }) });
  };
  const age = ageOf(a);
  return (
    <>
      <Heading number={n} title={b.title} subtitle={b.subtitle} />
      <View style={[styles.wheelArea, { flexDirection: 'row' }]}>
        <View style={styles.wheelCol}>
          <Overline>{b.day}</Overline>
          {/* key: a roleta do dia recomeça quando o mês muda de tamanho. */}
          <Wheel key={maxDay} size="tiny" label={b.day} min={1} max={maxDay} value={date.d} onChange={(d) => change({ d })} />
        </View>
        <View style={styles.wheelCol}>
          <Overline>{b.month}</Overline>
          <Wheel
            size="tiny"
            label={b.month}
            min={1}
            max={12}
            value={date.m}
            format={(m) => b.months[m - 1]}
            onChange={(m) => change({ m })}
          />
        </View>
        <View style={[styles.wheelCol, { flex: 1.3 }]}>
          <Overline>{b.year}</Overline>
          <Wheel
            size="tiny"
            label={b.year}
            min={thisYear - LIMITS.age[1]}
            max={thisYear - LIMITS.age[0]}
            value={date.y}
            onChange={(y) => change({ y })}
          />
        </View>
      </View>
      <Text style={[styles.ageLine, isUnderage(a) && { color: ink.danger }]}>
        {isUnderage(a) ? s.data.underage : age !== null ? fmt(b.age, { n: age }) : ' '}
      </Text>
    </>
  );
}

function BodyScreen({ a, set, n }: Props) {
  const d = s.data;
  // Peso em duas roletas: quilos e a casa depois da vírgula (ex.: 70 | ,5 kg).
  const w = parseNumber(a.weight) ?? 70;
  const kg = Math.floor(w);
  const tenth = Math.round((w - kg) * 10) % 10;
  const setWeight = (k: number, t: number) => set({ weight: t ? `${k},${t}` : String(k) });
  return (
    <>
      <Heading number={n} title={s.body.title} subtitle={s.body.subtitle} />
      <View style={[styles.wheelArea, { flexDirection: 'row' }]}>
        <View style={styles.wheelCol}>
          <Overline>{d.weight}</Overline>
          <View style={styles.weightRow}>
            <View style={{ flex: 1.2 }}>
              <Wheel
                size="small"
                label={d.weight}
                min={LIMITS.weight[0]}
                max={LIMITS.weight[1] - 1}
                value={kg}
                onChange={(v) => setWeight(v, tenth)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Wheel
                size="small"
                label={d.weightDecimal}
                unit={d.weightUnit}
                min={0}
                max={9}
                value={tenth}
                format={(t) => `,${t}`}
                onChange={(t) => setWeight(kg, t)}
              />
            </View>
          </View>
        </View>
        <View style={styles.wheelCol}>
          <Overline>{d.height}</Overline>
          <Wheel
            size="small"
            label={d.height}
            unit={d.heightUnit}
            min={LIMITS.height[0]}
            max={LIMITS.height[1]}
            value={parseNumber(a.height) ?? 170}
            onChange={(v) => set({ height: String(v) })}
          />
        </View>
      </View>
    </>
  );
}

function SexScreen({ a, set, n }: Props) {
  const o = s.data.sexOptions;
  return (
    <>
      <Heading number={n} title={s.sex.title} subtitle={s.sex.subtitle} />
      <View style={styles.list}>
        {(Object.keys(o) as Sex[]).map((sex) => (
          <Option
            key={sex}
            label={o[sex]}
            selected={a.sex === sex}
            onPress={() => set({ sex })}
          />
        ))}
      </View>
    </>
  );
}

function GoalScreen({ a, set, n }: Props) {
  const g = s.goal;
  return (
    <>
      <Heading number={n} title={g.title} subtitle={g.subtitle} />
      <View style={styles.list}>
        {(Object.keys(g.options) as Goal[]).map((goal) => (
          <Option
            key={goal}
            label={g.options[goal].label}
            hint={g.options[goal].hint}
            selected={a.goal === goal}
            onPress={() => set({ goal })}
          />
        ))}
      </View>
    </>
  );
}

function LevelScreen({ a, set, n }: Props) {
  const l = s.level;
  return (
    <>
      <Heading number={n} title={l.title} subtitle={l.subtitle} />
      <View style={styles.list}>
        {(Object.keys(l.options) as Level[]).map((level) => (
          <Option
            key={level}
            label={l.options[level].label}
            hint={l.options[level].hint}
            selected={a.level === level}
            onPress={() => set({ level })}
          />
        ))}
      </View>
    </>
  );
}

const MINUTES = [15, 30, 45, 60] as const;

function RoutineScreen({ a, set, n }: Props) {
  const r = s.routine;
  return (
    <>
      <Heading number={n} title={r.title} subtitle={r.subtitle} />
      <View style={styles.list}>
        <Overline>{r.days}</Overline>
        <View style={styles.daysCard}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => {
            const on = d <= a.daysPerWeek;
            return (
              <Pressable
                key={d}
                accessibilityRole="radio"
                accessibilityState={{ selected: a.daysPerWeek === d }}
                accessibilityLabel={`${d}`}
                onPress={() => {
                  buzz('select');
                  set({ daysPerWeek: d });
                }}
                hitSlop={4}
                style={[styles.day, on && styles.dayOn]}
              >
                <Text style={[styles.dayText, on && { color: ink.bg }]}>{d}</Text>
              </Pressable>
            );
          })}
        </View>
        <Overline>{r.minutes}</Overline>
        {MINUTES.map((m) => (
          <Option
            key={m}
            label={fmt(r.minutesValue, { n: m })}
            selected={a.minutesPerSession === m}
            onPress={() => set({ minutesPerSession: m })}
          />
        ))}
      </View>
    </>
  );
}

function RestrictionsScreen({ a, set, n }: Props) {
  const r = s.restrictions;
  return (
    <>
      <Heading number={n} title={r.title} subtitle={r.subtitle} />
      <View style={styles.list}>
        <Option
          multi
          label={r.jumpsNoise.label}
          hint={r.jumpsNoise.hint}
          selected={a.avoidJumpsNoise}
          onPress={() => set({ avoidJumpsNoise: !a.avoidJumpsNoise })}
        />
        <Option
          multi
          label={r.impact.label}
          hint={r.impact.hint}
          selected={a.avoidImpact}
          onPress={() => set({ avoidImpact: !a.avoidImpact })}
        />
      </View>
    </>
  );
}

/** Equipamentos por categoria (spec seção 4). Os sempre disponíveis não aparecem. */
const EQUIPMENT_GROUPS: { key: keyof typeof s.equipment.categories; items: Equipamento[] }[] = [
  { key: 'pesos', items: ['halteres', 'barra_anilhas', 'kettlebell', 'caneleira'] },
  { key: 'barras', items: ['barra_fixa', 'step'] },
  { key: 'elasticos', items: ['elastico_alca', 'miniband'] },
  { key: 'cardio', items: ['corda'] },
];

function EquipmentScreen({ a, set, n }: Props) {
  const e = s.equipment;
  const toggle = (item: Equipamento) =>
    set({ equipment: a.equipment.includes(item) ? a.equipment.filter((x) => x !== item) : [...a.equipment, item] });
  return (
    <>
      <Heading number={n} title={e.title} subtitle={e.subtitle} />
      {EQUIPMENT_GROUPS.map((group) => (
        <View key={group.key} style={styles.list}>
          <Overline>{e.categories[group.key]}</Overline>
          {group.items.map((item) => (
            <Option
              multi
              key={item}
              label={e.items[item as keyof typeof e.items]}
              selected={a.equipment.includes(item)}
              onPress={() => toggle(item)}
            >
              {item === 'halteres' && (
                <DarkField
                  label={e.dumbbellMax}
                  unit={e.kgUnit}
                  value={a.dumbbellMaxKg}
                  onChangeText={(dumbbellMaxKg) => set({ dumbbellMaxKg })}
                  keyboardType="decimal-pad"
                  maxLength={5}
                  error={rangeError(a.dumbbellMaxKg, LIMITS.dumbbell)}
                />
              )}
              {item === 'barra_anilhas' && (
                <DarkField
                  label={e.barbellMax}
                  unit={e.kgUnit}
                  value={a.barbellMaxKg}
                  onChangeText={(barbellMaxKg) => set({ barbellMaxKg })}
                  keyboardType="decimal-pad"
                  maxLength={5}
                  error={rangeError(a.barbellMaxKg, LIMITS.barbell)}
                />
              )}
            </Option>
          ))}
        </View>
      ))}
      {a.equipment.length === 0 && <Text style={styles.note}>{e.none}</Text>}
    </>
  );
}

function ConsentScreen({ a, set, n }: Props) {
  const c = s.consent;
  return (
    <>
      <Heading number={n} title={c.title} />
      <View style={styles.warning}>
        <Text style={styles.warningText}>{c.health}</Text>
      </View>
      <View style={styles.list}>
        <Option multi label={c.healthAck} selected={a.healthAck} onPress={() => set({ healthAck: !a.healthAck })} />
        <Option
          multi
          label={c.dataConsent}
          selected={a.healthDataConsent}
          onPress={() => set({ healthDataConsent: !a.healthDataConsent })}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.bg },
  header: { height: 48, paddingHorizontal: 16, justifyContent: 'center' },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: ink.card, alignItems: 'center', justifyContent: 'center' },
  fixed: { flex: 1, paddingHorizontal: 24, paddingTop: 8, gap: 24 },
  scroll: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24, gap: 24 },
  list: { gap: 10 },
  footer: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 12, gap: 16 },
  note: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: ink.muted, textAlign: 'center' },
  brand: { fontFamily: fonts.black, fontSize: 76, letterSpacing: -3.5, color: ink.text, includeFontPadding: false },
  tagline: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.6, color: ink.text },
  bars: { height: 170, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 10 },
  barLabels: { flexDirection: 'row', gap: 8 },
  barLabel: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 12, color: ink.faint },
  wheelArea: { flex: 1, justifyContent: 'center' },
  ageLine: { fontFamily: fonts.semibold, fontSize: 15, color: ink.muted, textAlign: 'center', marginBottom: 12 },
  weightRow: { flexDirection: 'row', alignSelf: 'stretch' },
  wheelCol: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  daysCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: ink.card,
    borderRadius: 16,
    padding: 12,
  },
  day: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: ink.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: ink.text, borderColor: ink.text },
  dayText: { fontFamily: fonts.bold, fontSize: 15, color: ink.muted },
  warning: { backgroundColor: ink.card, borderRadius: 16, borderLeftWidth: 3, borderLeftColor: ink.text, padding: 16 },
  warningText: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: ink.text },
});
