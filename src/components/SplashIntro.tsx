import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { strings } from '@/i18n';
import { fonts } from '@/theme';

const LETTERS = ['m', 'o', 'v', 'i'];
const native = true;

/**
 * Abertura do app: as letras de "movi" sobem uma a uma, o ponto "cai" no lugar
 * e a frase aparece. Fica por cima do app enquanto ele carrega (`ready`) e some
 * com um fade (~4 s no total). Só quando o app abre do zero: voltar de outro
 * app não mostra de novo (o componente vive no layout raiz e não remonta).
 */
export function SplashIntro({ ready }: { ready: boolean }) {
  const [letters] = useState(() => LETTERS.map(() => new Animated.Value(0)));
  const [dot] = useState(() => new Animated.Value(0));
  const [tagline] = useState(() => new Animated.Value(0));
  const [exit] = useState(() => new Animated.Value(0));
  const [introDone, setIntroDone] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    Animated.sequence([
      Animated.delay(250),
      Animated.stagger(
        160,
        letters.map((v) =>
          Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
        ),
      ),
      Animated.timing(dot, { toValue: 1, duration: 550, easing: Easing.out(Easing.back(2.2)), useNativeDriver: native }),
      Animated.timing(tagline, { toValue: 1, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.delay(1000),
    ]).start(() => setIntroDone(true));
  }, [letters, dot, tagline]);

  useEffect(() => {
    if (!introDone || !ready) return;
    Animated.timing(exit, { toValue: 1, duration: 550, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(() =>
      setGone(true),
    );
  }, [introDone, ready, exit]);

  if (gone) return null;

  return (
    <Animated.View
      pointerEvents={introDone && ready ? 'none' : 'auto'}
      style={[styles.overlay, { opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}
    >
      <StatusBar style="light" />
      <Animated.View
        style={[styles.center, { transform: [{ scale: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }]}
      >
        <View style={styles.word}>
          {LETTERS.map((l, i) => (
            <Animated.Text
              key={l}
              style={[
                styles.letter,
                {
                  opacity: letters[i],
                  transform: [{ translateY: letters[i].interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }],
                },
              ]}
            >
              {l}
            </Animated.Text>
          ))}
          <Animated.Text
            style={[
              styles.letter,
              {
                opacity: dot,
                transform: [
                  { translateY: dot.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) },
                  { scale: dot.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                ],
              },
            ]}
          >
            .
          </Animated.Text>
        </View>
        <Animated.Text
          style={[
            styles.tagline,
            {
              opacity: tagline,
              transform: [{ translateY: tagline.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
            },
          ]}
        >
          {strings.intro.tagline}
        </Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  center: { alignItems: 'center', gap: 14 },
  word: { flexDirection: 'row', alignItems: 'flex-end' },
  letter: { fontFamily: fonts.black, fontSize: 72, letterSpacing: -2.5, color: '#FFFFFF', includeFontPadding: false },
  tagline: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 3, color: '#8E8E93', textTransform: 'uppercase' },
});
