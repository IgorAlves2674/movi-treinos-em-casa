import { memo, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';

import { FigureView } from '@/components/figure/FigureView';
import { animacaoDoBoneco, type Exercicio } from '@/content/exercises';
import { imagensExercicios } from '@/content/exercises/imagens';
import type { FigureView as View3D } from '@/figure/types';

type Props = {
  exercise: Exercicio;
  /** Vista do boneco (só vale para exercícios ainda sem ilustração). */
  view?: View3D;
  /** Miniatura parada. */
  still?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** O exercício já tem ilustração? (Se não, aparece o boneco.) */
export const hasIllustration = (id: string) => !!imagensExercicios[id];

/** Ilustração do exercício alternando as poses; sem ilustração, mostra o boneco. */
export const ExerciseFigure = memo(function ExerciseFigure({ exercise, view, still = false, style }: Props) {
  const anim = useMemo(() => animacaoDoBoneco(exercise), [exercise]);
  const images = imagensExercicios[exercise.id];
  if (!images) {
    return <FigureView anim={anim} view={view ?? exercise.vistas[0]} frozenAt={still ? 0.4 : undefined} style={style} />;
  }
  if (still || images.length === 1) {
    return (
      <View style={[styles.stage, style]}>
        <Pose source={images[Math.min(1, images.length - 1)]} label={exercise.nome} />
      </View>
    );
  }
  return <Poses key={exercise.id} images={images} durationMs={anim.durationMs} label={exercise.nome} style={style} />;
});

function Pose({ source, label }: { source: ImageSourcePropType; label?: string }) {
  return (
    <Image
      source={source}
      style={styles.image}
      resizeMode="contain"
      fadeDuration={0}
      accessible={!!label}
      accessibilityLabel={label}
    />
  );
}

/** Mostra uma pose de cada vez, com uma troca rápida e suave entre elas. */
function Poses({
  images,
  durationMs,
  label,
  style,
}: {
  images: ImageSourcePropType[];
  durationMs: number;
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [opacities] = useState(() => images.slice(1).map(() => new Animated.Value(0)));

  useEffect(() => {
    const hold = Math.min(1300, Math.max(400, durationMs / images.length));
    const fade = Math.min(180, hold * 0.35);
    const to = (v: Animated.Value, toValue: number) =>
      Animated.timing(v, { toValue, duration: fade, easing: Easing.linear, useNativeDriver: true });
    // As poses ficam empilhadas: cada uma aparece por cima da anterior; no fim, todas somem e volta a primeira.
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(hold - fade),
        ...opacities.flatMap((v) => [to(v, 1), Animated.delay(hold - fade)]),
        Animated.parallel(opacities.map((v) => to(v, 0))),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacities, durationMs, images.length]);

  return (
    <View style={[styles.stage, style]}>
      <Pose source={images[0]} label={label} />
      {opacities.map((opacity, i) => (
        <Animated.View key={i} style={[styles.layer, { opacity }]}>
          <Pose source={images[i + 1]} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: '100%', aspectRatio: 13 / 10, backgroundColor: '#FFFFFF', borderRadius: 13, overflow: 'hidden' },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF' },
  image: { width: '100%', height: '100%' },
});
