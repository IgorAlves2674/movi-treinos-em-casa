import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ExerciseFigure } from '@/components/ExerciseFigure';
import { NextIcon, PauseIcon, PlayIcon } from '@/components/icons';
import type { Exercicio } from '@/content/exercises';
import { strings } from '@/i18n';
import { fonts, ink, radius } from '@/theme';

export const MINI_HEIGHT = 64;

export type MiniControl = 'play' | 'pause' | 'skip' | null;

/**
 * Barra do exercício atual embaixo da lista (como a música tocando no Spotify).
 * Tocar abre o player; o botão da direita pausa, continua ou pula o descanso.
 */
export function MiniPlayer({
  exercise,
  title,
  subtitle,
  time,
  progress,
  control,
  onControl,
  onOpen,
}: {
  exercise?: Exercicio;
  title: string;
  subtitle: string;
  /** Contagem (ex.: "0:32"), quando há. */
  time?: string;
  /** Andamento do treino, de 0 a 1. */
  progress: number;
  control: MiniControl;
  onControl: () => void;
  onOpen: () => void;
}) {
  const s = strings.player;
  return (
    <View style={styles.bar}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${s.expand}: ${title}`}
        style={styles.main}
      >
        <View style={styles.thumb}>{exercise && <ExerciseFigure exercise={exercise} still />}</View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        {time && <Text style={styles.time}>{time}</Text>}
      </Pressable>
      {control && (
        <Pressable
          onPress={onControl}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={control === 'pause' ? s.pause : control === 'skip' ? s.skipRest : s.start}
          style={styles.btn}
        >
          {control === 'pause' ? <PauseIcon /> : control === 'skip' ? <NextIcon /> : <PlayIcon />}
        </Pressable>
      )}
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(Math.min(Math.max(progress, 0), 1) * 100)}%`,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: MINI_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: radius.md,
    backgroundColor: ink.cardActive,
    overflow: 'hidden',
  },
  main: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  title: { fontFamily: fonts.bold, fontSize: 14, color: ink.text },
  sub: { fontFamily: fonts.regular, fontSize: 12, color: ink.muted },
  time: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: ink.text,
    fontVariant: ['tabular-nums'],
  },
  btn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ink.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 0,
    height: 2,
    backgroundColor: ink.line,
  },
  fill: { height: 2, backgroundColor: ink.text },
});
