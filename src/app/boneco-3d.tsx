import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/form';
import { Figure3D } from '@/components/figure/Figure3D';
import { FigureView } from '@/components/figure/FigureView';
import { ViewSelector } from '@/components/figure/ViewSelector';
import { Card, SecondaryButton, T } from '@/components/ui';
import { animacaoDoBoneco, EXERCICIOS } from '@/content/exercises';
import type { FigureView as View3D } from '@/figure/types';
import { fmt, strings } from '@/i18n';
import { colors, spacing } from '@/theme';

const d = strings.dev;

/**
 * Teste do boneco 3D (só em desenvolvimento): um boneco por vez, para comparar
 * com o 2D e medir se fica fluido no celular.
 */
export default function Figure3DTestScreen() {
  // ?id=flexao_padrao abre direto num exercício.
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [i, setI] = useState(() => Math.max(0, EXERCICIOS.findIndex((e) => e.id === id)));
  const [mode, setMode] = useState<'2d' | '3d'>('3d');
  const [stats, setStats] = useState<{ fps: number; frameMs: number } | null>(null);
  const ex = EXERCICIOS[i];
  const anim = useMemo(() => animacaoDoBoneco(ex), [ex]);
  const [view, setView] = useState<View3D>('lateral');
  const shownView = ex.vistas.includes(view) ? view : ex.vistas[0];
  const go = (n: number) => setI((n + EXERCICIOS.length) % EXERCICIOS.length);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: d.figure3dTitle }} />
      <View style={styles.row}>
        <Chip label={d.mode3d} selected={mode === '3d'} onPress={() => setMode('3d')} />
        <Chip label={d.mode2d} selected={mode === '2d'} onPress={() => setMode('2d')} />
      </View>
      {mode === '3d' ? (
        // 3D com qualquer vista (o exercício deitado também pode ser visto de frente).
        <Figure3D anim={anim} view={view} onStats={setStats} />
      ) : (
        <FigureView anim={anim} view={shownView} />
      )}
      <ViewSelector
        views={mode === '3d' ? ['lateral', 'frente', 'costas'] : ex.vistas}
        value={mode === '3d' ? view : shownView}
        onChange={setView}
      />
      <Card style={{ gap: 4 }}>
        <T variant="title">
          {i + 1}/{EXERCICIOS.length} · {ex.nome}
        </T>
        {mode === '3d' && (
          <>
            <T variant="caption" color={colors.primary}>
              {stats ? fmt(d.figure3dStats, { fps: Math.round(stats.fps), ms: stats.frameMs.toFixed(1) }) : d.figure3dMeasuring}
            </T>
            <T variant="caption" color={colors.textSecondary}>
              {d.figure3dHint}
            </T>
          </>
        )}
      </Card>
      <View style={styles.row}>
        <SecondaryButton label={d.prev} onPress={() => go(i - 1)} style={{ flex: 1 }} />
        <SecondaryButton label={d.next} onPress={() => go(i + 1)} style={{ flex: 1 }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
});
