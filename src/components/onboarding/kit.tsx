import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { CheckIcon } from '@/components/icons';
import { buzz } from '@/lib/buzz';
import { fonts, ink } from '@/theme';

/**
 * Peças do onboarding no tema escuro (preto e branco): título com o número da
 * pergunta apagado ao fundo, opções em linhas, pontinhos de progresso e botão.
 */

/** Título da pergunta com o número grande apagado à direita. */
export function Heading({ number, title, subtitle }: { number?: number; title: string; subtitle?: string }) {
  return (
    <View style={styles.heading}>
      {number !== undefined && (
        <Text style={styles.ghost} numberOfLines={1} accessibilityElementsHidden importantForAccessibility="no">
          {String(number).padStart(2, '0')}
        </Text>
      )}
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

/** Marca redonda da direita: vazia ou branca com o visto. */
function Mark({ on }: { on: boolean }) {
  return <View style={[styles.mark, on && styles.markOn]}>{on && <CheckIcon color={ink.bg} size={13} />}</View>;
}

/** Linha de escolha. `multi` = várias podem ficar marcadas (caixa de marcar). */
export function Option({
  label,
  hint,
  selected,
  onPress,
  multi = false,
  children,
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
  multi?: boolean;
  /** Conteúdo extra quando marcada (ex.: peso do halter). */
  children?: ReactNode;
}) {
  return (
    <View style={[styles.option, selected && styles.optionOn]}>
      <Pressable
        accessibilityRole={multi ? 'checkbox' : 'radio'}
        accessibilityState={multi ? { checked: selected } : { selected }}
        onPress={() => {
          buzz('select');
          onPress();
        }}
        style={({ pressed }) => [styles.optionRow, { opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.optionLabel}>{label}</Text>
          {hint ? <Text style={styles.optionHint}>{hint}</Text> : null}
        </View>
        <Mark on={selected} />
      </Pressable>
      {selected && children ? <View style={styles.optionExtra}>{children}</View> : null}
    </View>
  );
}

/** Rótulo pequeno em maiúsculas (ex.: categoria de equipamento). */
export function Overline({ children }: { children: string }) {
  return <Text style={styles.overline}>{children.toUpperCase()}</Text>;
}

/** Campo de texto escuro, com unidade e erro. `big` para o nome. */
export function DarkField({
  label,
  unit,
  error,
  big = false,
  ...input
}: TextInputProps & { label: string; unit?: string; error?: string | null; big?: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      {!big && <Text style={styles.fieldLabel}>{label}</Text>}
      <View style={[styles.input, big && styles.inputBig, error ? { borderColor: ink.danger } : null]}>
        <TextInput
          placeholderTextColor={ink.faint}
          selectionColor={ink.text}
          keyboardAppearance="dark"
          {...input}
          style={[styles.inputText, big && styles.inputTextBig]}
          accessibilityLabel={label}
        />
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/** Pontinhos de progresso: o atual fica branco e mais comprido. */
export function Dots({ count, index }: { count: number; index: number }) {
  return (
    <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, i === index && styles.dotOn, i < index && styles.dotDone]} />
      ))}
    </View>
  );
}

/** Botão principal: branco quando dá para seguir, apagado quando não. */
export function MainButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.button, disabled && styles.buttonOff, { opacity: pressed ? 0.85 : 1 }]}
    >
      <Text style={[styles.buttonText, disabled && { color: ink.line }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Entrada da tela: desliza um pouco para o lado (conforme avança ou volta) e aparece.
 * Sem o driver nativo de propósito: no iPhone, quando o teclado abre no meio da
 * animação (tela do nome), a tela redesenha e a opacidade nativa voltava a zero,
 * deixando tudo preto. A animação é curta e leve, então rodar em JS não pesa.
 */
export function Slide({ dir, children }: { dir: 1 | -1; children: ReactNode }) {
  const [anim] = useState(() => {
    const t = new Animated.Value(0);
    return { t, translateX: t.interpolate({ inputRange: [0, 1], outputRange: [dir * 36, 0] }) };
  });
  useEffect(() => {
    const a = Animated.timing(anim.t, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    // Para a animação se a tela sair antes do fim.
    return () => a.stop();
  }, [anim]);
  return (
    <Animated.View style={{ flex: 1, opacity: anim.t, transform: [{ translateX: anim.translateX }] }}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 8, paddingTop: 4 },
  ghost: {
    position: 'absolute',
    right: -6,
    top: -22,
    fontFamily: fonts.black,
    fontSize: 104,
    letterSpacing: -6,
    color: ink.ghost,
    includeFontPadding: false,
  },
  title: { fontFamily: fonts.black, fontSize: 31, lineHeight: 36, letterSpacing: -1.1, color: ink.text, paddingRight: 64 },
  subtitle: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: ink.muted, paddingRight: 24 },
  option: { backgroundColor: ink.card, borderRadius: 16, borderWidth: 1, borderColor: ink.card },
  optionOn: { backgroundColor: ink.cardActive, borderColor: ink.line },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingVertical: 14, paddingHorizontal: 16 },
  optionLabel: { fontFamily: fonts.semibold, fontSize: 16, color: ink.text },
  optionHint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: ink.muted },
  optionExtra: { paddingHorizontal: 16, paddingBottom: 16 },
  mark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ink.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markOn: { backgroundColor: ink.text, borderColor: ink.text },
  overline: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.6, color: ink.muted, marginTop: 6 },
  fieldLabel: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.5, color: ink.muted, textTransform: 'uppercase' },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 52,
    borderRadius: 14,
    backgroundColor: ink.bg,
    borderWidth: 1,
    borderColor: ink.border,
    paddingHorizontal: 16,
  },
  inputBig: { height: 64, backgroundColor: ink.card, borderColor: ink.card, borderRadius: 16 },
  // outlineWidth: tira a moldura de foco do navegador (no celular não existe).
  inputText: { flex: 1, height: '100%', fontFamily: fonts.medium, fontSize: 17, color: ink.text, outlineWidth: 0 },
  inputTextBig: { fontFamily: fonts.bold, fontSize: 22 },
  unit: { fontFamily: fonts.medium, fontSize: 15, color: ink.muted },
  error: { fontFamily: fonts.medium, fontSize: 13, color: ink.danger },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: ink.border },
  dotDone: { backgroundColor: ink.faint },
  dotOn: { width: 18, backgroundColor: ink.text },
  button: { height: 54, borderRadius: 27, backgroundColor: ink.text, alignItems: 'center', justifyContent: 'center' },
  buttonOff: { backgroundColor: ink.card },
  buttonText: { fontFamily: fonts.bold, fontSize: 16, color: ink.bg },
});
