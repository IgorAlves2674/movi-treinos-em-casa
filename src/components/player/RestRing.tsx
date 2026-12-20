import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { mmss } from '@/lib/dates';
import { fonts, ink } from '@/theme';

const SIZE = 260;
const STROKE = 10;
const R = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * R;

/**
 * Contagem do descanso num anel branco que vai esvaziando (no lugar da imagem do
 * exercício, para não parecer que já é hora de fazer o próximo).
 */
export function RestRing({ remaining, total, label }: { remaining: number; total: number; label: string }) {
  const left = Math.max(0, remaining);
  const frac = total > 0 ? Math.min(1, left / total) : 0;
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`${label}: ${mmss(left)}`}>
      <Svg width={SIZE} height={SIZE} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={ink.border} strokeWidth={STROKE} fill="none" />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={ink.text}
          strokeWidth={STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${LENGTH} ${LENGTH}`}
          strokeDashoffset={LENGTH * (1 - frac)}
        />
      </Svg>
      <View style={styles.center}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.time}>{mmss(left)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'center', width: SIZE, height: SIZE, marginVertical: 12 },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: ink.muted },
  time: { fontFamily: fonts.black, fontSize: 64, letterSpacing: -2, color: ink.text, fontVariant: ['tabular-nums'] },
});
