import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { EyeIcon } from '@/components/icons';
import { MoviSymbol } from '@/components/MoviSymbol';
import { fmt, strings } from '@/i18n';
import {
  confirmSignUp,
  finishWebGoogleLogin,
  MIN_PASSWORD,
  resetPasswordWithCode,
  sendPasswordResetCode,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '@/sync/authActions';
import { fonts } from '@/theme';

const s = strings.login;
type Mode = 'start' | 'signin' | 'signup' | 'signupCode' | 'reset' | 'resetCode';

// Tela escura, preto e branco (nova identidade visual).
const C = {
  bg: '#000000',
  text: '#FFFFFF',
  muted: '#8E8E93',
  faint: '#636366',
  card: '#1C1C1E',
  border: '#2C2C2E',
  danger: '#FF6B5E',
};

/**
 * Tela de login (etapa 11): Google ou e-mail e senha. Começa com a logo grande
 * apagada no fundo e dois botões; o formulário de e-mail só aparece ao tocar em
 * "Continuar com e-mail". Ao entrar, o app segue sozinho (rotas protegidas no _layout).
 */
export default function LoginScreen() {
  const [mode, setMode] = useState<Mode>('start');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  // Navegador: voltando do Google com ?code= na URL.
  useEffect(() => {
    void finishWebGoogleLogin().then((r) => {
      if (r && !r.ok) setError(r.error);
    });
  }, []);

  /** Roda uma ação de login com "aguarde" e erro; evita toque duplo. */
  async function run(action: () => Promise<{ ok: boolean; error?: string; cancelled?: boolean } | void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const r = await action();
      if (r && !r.ok && !r.cancelled && r.error) setError(r.error);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const go = (m: Mode) => {
    setMode(m);
    setError(null);
    setCode('');
    if (m === 'signin' || m === 'signup' || m === 'resetCode') setPassword('');
  };

  const checkEmail = () => (email.includes('@') ? null : s.errors.fillEmail);
  const checkPassword = () => (password.length >= MIN_PASSWORD ? null : fmt(s.errors.fillPassword, { n: MIN_PASSWORD }));

  function submit() {
    if (mode === 'signin' || mode === 'signup') {
      const bad = checkEmail() ?? (mode === 'signup' ? checkPassword() : password ? null : s.errors.typePassword);
      if (bad) return setError(bad);
      if (mode === 'signin') return run(() => signInWithEmail(email, password));
      return run(async () => {
        const r = await signUpWithEmail(email, password);
        if (r.ok && r.needsCode) go('signupCode');
        return r;
      });
    }
    if (mode === 'signupCode') return run(() => confirmSignUp(email, code));
    if (mode === 'reset') {
      const bad = checkEmail();
      if (bad) return setError(bad);
      return run(async () => {
        const r = await sendPasswordResetCode(email);
        if (r.ok) go('resetCode');
        return r;
      });
    }
    const bad = checkPassword();
    if (bad) return setError(bad);
    return run(() => resetPasswordWithCode(email, code, password));
  }

  const isCode = mode === 'signupCode' || mode === 'resetCode';
  const back = () => go(mode === 'signin' || mode === 'signup' ? 'start' : 'signin');

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Backdrop compact={mode !== 'start'} />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        {mode === 'start' ? (
          <View style={styles.start}>
            <Brand />
            <View style={styles.buttons}>
              <WhiteButton disabled={busy} onPress={() => run(signInWithGoogle)} icon={<GoogleG />} label={s.google} />
              <DarkButton disabled={busy} onPress={() => go('signin')} label={s.emailButton} />
              {error && <Text style={[styles.error, { textAlign: 'center' }]}>{error}</Text>}
              <View style={styles.legal}>
                <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/privacidade')}>
                  <Text style={styles.legalText}>{s.privacyLink}</Text>
                </Pressable>
                <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/termos')}>
                  <Text style={styles.legalText}>{s.termsLink}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : (
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
              <Pressable accessibilityRole="button" onPress={back} hitSlop={12} style={styles.backBtn}>
                <Svg width={22} height={22} viewBox="0 0 24 24">
                  <Path d="M15 5l-7 7 7 7" stroke={C.text} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </Pressable>

              <View style={{ gap: 8, marginBottom: 8 }}>
                <Text style={styles.title}>
                  {
                    {
                      signin: s.signInTitle,
                      signup: s.signUpTitle,
                      signupCode: s.codeTitle,
                      reset: s.resetTitle,
                      resetCode: s.resetTitle,
                    }[mode]
                  }
                </Text>
                {(mode === 'reset' || isCode) && (
                  <Text style={styles.hint}>{isCode ? fmt(s.codeSent, { email: email.trim() }) : s.resetHint}</Text>
                )}
              </View>

              {!isCode && (
                <DarkField
                  label={s.email}
                  value={email}
                  onChangeText={setEmail}
                  placeholder={s.emailPlaceholder}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType={mode === 'reset' ? 'send' : 'next'}
                  onSubmitEditing={mode === 'reset' ? submit : undefined}
                />
              )}
              {isCode && (
                <DarkField
                  label={s.code}
                  value={code}
                  onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  maxLength={6}
                />
              )}
              {(mode === 'signin' || mode === 'signup' || mode === 'resetCode') && (
                <DarkField
                  label={mode === 'signin' ? s.password : fmt(mode === 'signup' ? s.passwordNew : s.newPassword, { n: MIN_PASSWORD })}
                  value={password}
                  onChangeText={setPassword}
                  secret
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  textContentType={mode === 'signin' ? 'password' : 'newPassword'}
                  returnKeyType="go"
                  onSubmitEditing={submit}
                />
              )}

              {error && <Text style={styles.error}>{error}</Text>}

              <WhiteButton
                label={
                  busy
                    ? s.working
                    : { signin: s.signIn, signup: s.signUp, signupCode: s.confirm, reset: s.sendCode, resetCode: s.savePassword }[mode]
                }
                onPress={submit}
                disabled={busy || (isCode && code.length < 6)}
                style={{ marginTop: 8 }}
              />

              {mode === 'signin' && (
                <>
                  <TextLink label={s.forgot} onPress={() => go('reset')} />
                  <TextLink label={s.toSignUp} onPress={() => go('signup')} />
                </>
              )}
              {mode === 'signup' && <TextLink label={s.toSignIn} onPress={() => go('signin')} />}
            </ScrollView>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </View>
  );
}

/** Fundo: brilho suave e a logo grande e apagada, sumindo no preto. Entra com um fade. */
function Backdrop({ compact }: { compact: boolean }) {
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [anim]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="28%" rx="75%" ry="38%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.1} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#glow)" />
      </Svg>
      {/* O boneco só aparece na tela inicial; nos formulários ele atrapalha a leitura */}
      {!compact && (
        <Animated.View
          style={[
            styles.symbolWrap,
            {
              opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.22] }),
              transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
            },
          ]}
        >
          <MoviSymbol size={360} />
        </Animated.View>
      )}
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.35" stopColor="#000000" stopOpacity={0} />
            <Stop offset="0.62" stopColor="#000000" stopOpacity={0.9} />
            <Stop offset="0.72" stopColor="#000000" stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fade)" />
      </Svg>
    </View>
  );
}

function Brand() {
  return (
    <View style={styles.brand}>
      <Text style={styles.logo}>movi.</Text>
      <Text style={styles.tagline}>{strings.intro.tagline}</Text>
    </View>
  );
}

/** Campo escuro. `secret`: senha, oculta por padrão, com o olho para mostrar. */
function DarkField({ label, secret = false, ...input }: TextInputProps & { label: string; secret?: boolean }) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View>
        <TextInput
          secureTextEntry={secret && !shown}
          placeholderTextColor={C.faint}
          selectionColor={C.text}
          {...input}
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          accessibilityLabel={label}
          style={[styles.input, secret && { paddingRight: 52 }, focused && { borderColor: C.muted }]}
        />
        {secret && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? s.hidePassword : s.showPassword}
            onPress={() => setShown(!shown)}
            hitSlop={8}
            style={({ pressed }) => [styles.eye, { opacity: pressed ? 0.6 : 1 }]}
          >
            <EyeIcon color={C.muted} off={shown} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

type BtnProps = { label: string; onPress: () => void; disabled?: boolean; icon?: React.ReactNode; style?: object };

function WhiteButton({ label, onPress, disabled, icon, style }: BtnProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.btn, styles.white, { opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}
    >
      {icon}
      <Text style={[styles.btnText, { color: '#000000' }]}>{label}</Text>
    </Pressable>
  );
}

function DarkButton({ label, onPress, disabled }: BtnProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.btn, styles.dark, { opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }]}
    >
      <Text style={[styles.btnText, { color: C.text }]}>{label}</Text>
    </Pressable>
  );
}

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 4 }}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

/** "G" colorido do Google (padrão visual exigido pelo Google). */
function GoogleG() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  symbolWrap: { position: 'absolute', top: 40, left: 0, right: 0, alignItems: 'center' },
  start: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 24, paddingBottom: 12, gap: 40 },
  brand: { alignItems: 'center', gap: 10 },
  logo: { fontFamily: fonts.black, fontSize: 60, letterSpacing: -2.2, color: C.text, includeFontPadding: false },
  tagline: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 3, color: C.muted, textTransform: 'uppercase' },
  buttons: { gap: 12 },
  btn: { height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  white: { backgroundColor: '#FFFFFF' },
  dark: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  btnText: { fontFamily: fonts.semibold, fontSize: 16 },
  legal: { flexDirection: 'row', justifyContent: 'center', gap: 28, marginTop: 10 },
  legalText: { fontFamily: fonts.regular, fontSize: 12, color: C.faint },
  form: { flexGrow: 1, padding: 24, paddingTop: 8, gap: 18 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  title: { fontFamily: fonts.black, fontSize: 34, letterSpacing: -1.2, color: C.text },
  hint: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: C.muted },
  fieldLabel: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.5, color: C.muted, textTransform: 'uppercase' },
  input: {
    height: 52,
    borderRadius: 14,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 16,
    color: C.text,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 52, alignItems: 'center', justifyContent: 'center' },
  error: { fontFamily: fonts.medium, fontSize: 14, color: C.danger },
  link: { fontFamily: fonts.semibold, fontSize: 15, color: C.text },
});
