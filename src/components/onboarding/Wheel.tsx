import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  View,
  type FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { buzz } from '@/lib/buzz';
import { fonts, ink } from '@/theme';

const ITEM = 58;
const VISIBLE = 5; // linhas visíveis: a do meio é a escolhida

/**
 * Roleta de números (data de nascimento, peso, altura): arrasta para cima e para baixo e o
 * número do meio fica grande. Vibra de leve a cada número.
 */
export function Wheel({
  min,
  max,
  value,
  onChange,
  unit = '',
  label,
  size = 'large',
  format = String,
}: {
  min: number;
  max: number;
  value: number;
  onChange: (n: number) => void;
  unit?: string;
  /** Nome lido pelo leitor de tela (ex.: "Peso"). */
  label: string;
  /** 'small' para duas roletas lado a lado; 'tiny' para três. */
  size?: 'large' | 'small' | 'tiny';
  /** Texto de cada item (ex.: 3 -> "mar"). */
  format?: (n: number) => string;
}) {
  const values = useMemo(() => Array.from({ length: max - min + 1 }, (_, i) => min + i), [min, max]);
  // Posição inicial fixa: calcular a cada render fazia a roleta ser puxada de volta
  // para o valor novo enquanto ainda rolava, e ela ficava indo e voltando sozinha.
  const [start] = useState(() => Math.min(Math.max(value - min, 0), max - min));
  const [scrollY] = useState(() => new Animated.Value(start * ITEM));
  const listRef = useRef<FlatList<number>>(null);
  const placed = useRef(false);
  const clamp = (i: number) => Math.min(Math.max(i, 0), values.length - 1);
  // Número no meio da roleta agora (muda enquanto arrasta).
  const [idx, setIdx] = useState(start);

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
        listener: (e: NativeSyntheticEvent<NativeScrollEvent>) =>
          setIdx(Math.min(Math.max(Math.round(e.nativeEvent.contentOffset.y / ITEM), 0), values.length - 1)),
      }),
    [scrollY, values.length],
  );

  // Cada número novo no meio: vibra de leve e avisa a tela.
  useEffect(() => {
    if (values[idx] === value) return;
    buzz('select');
    onChange(values[idx]);
  }, [idx, values, value, onChange]);

  const big = size === 'large' ? 54 : size === 'small' ? 40 : 30;
  const step = (n: number) => {
    const to = clamp(idx + n);
    listRef.current?.scrollToOffset({ offset: to * ITEM, animated: true });
    setIdx(to);
  };

  return (
    <View
      style={{ height: ITEM * VISIBLE }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: `${format(value)} ${unit}`.trim() }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <Animated.FlatList
        ref={listRef}
        data={values}
        keyExtractor={(n) => String(n)}
        getItemLayout={(_, i) => ({ length: ITEM, offset: ITEM * i, index: i })}
        contentContainerStyle={{ paddingVertical: ITEM * ((VISIBLE - 1) / 2) }}
        contentOffset={{ x: 0, y: start * ITEM }}
        onLayout={() => {
          // O Android nem sempre respeita contentOffset: posiciona uma vez ao aparecer.
          if (placed.current) return;
          placed.current = true;
          listRef.current?.scrollToOffset({ offset: start * ITEM, animated: false });
        }}
        snapToInterval={ITEM}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        initialNumToRender={Math.min(values.length, start + VISIBLE + 2)}
        windowSize={7}
        renderItem={({ item, index }) => {
          const range = [-2, -1, 0, 1, 2].map((d) => (index + d) * ITEM);
          const scale = scrollY.interpolate({
            inputRange: range,
            outputRange: [0.42, 0.62, 1, 0.62, 0.42],
            extrapolate: 'clamp',
          });
          const opacity = scrollY.interpolate({
            inputRange: range,
            outputRange: [0.12, 0.38, 1, 0.38, 0.12],
            extrapolate: 'clamp',
          });
          return (
            <Animated.View style={[styles.item, { opacity, transform: [{ scale }] }]}>
              <Text style={[styles.number, { fontSize: big, lineHeight: big * 1.12 }]}>{format(item)}</Text>
              {unit ? <Text style={styles.unit}>{unit}</Text> : null}
            </Animated.View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { height: ITEM, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6 },
  number: { fontFamily: fonts.black, color: ink.text, letterSpacing: -1.5, includeFontPadding: false },
  unit: { fontFamily: fonts.semibold, fontSize: 15, color: ink.muted },
});
