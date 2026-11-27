import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Field } from '@/components/form';
import { PrimaryButton, T } from '@/components/ui';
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
import { colors, fonts, radius, spacing } from '@/theme';

const s = strings.login;
type Mode = 'signin' | 'signup' | 'signupCode' | 'reset' | 'resetCode';

/**
 * Tela de login (etapa 11): Google ou e-mail e senha. Ao entrar, o app segue
 * sozinho (rotas protegidas no _layout): para o onboarding ou para o Início.
 */
export default function LoginScreen() {
  const [mode, setMode] = useState<Mode>('signin');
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
  const label = busy
    ? s.working
    : { signin: s.signIn, signup: s.signUp, signupCode: s.confirm, reset: s.sendCode, resetCode: s.savePassword }[mode];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <T variant="logo" color={colors.primary} style={styles.logo}>
              movi<T variant="logo" style={styles.logo}>.</T>
            </T>
            <T variant="body" color={colors.textSecondary} style={styles.center}>
              {s.tagline}
            </T>
          </View>

          {(mode === 'signin' || mode === 'signup') && (
            <>
              <GoogleButton disabled={busy} onPress={() => run(signInWithGoogle)} />
              <View style={styles.orRow}>
                <View style={styles.orLine} />
                <T variant="caption" color={colors.textSecondary}>
                  {s.or}
                </T>
                <View style={styles.orLine} />
              </View>
            </>
          )}

          {(mode === 'reset' || isCode) && (
            <View style={{ gap: 4 }}>
              <T variant="h2">{mode === 'signupCode' ? s.codeTitle : s.resetTitle}</T>
              <T variant="body" color={colors.textSecondary}>
                {isCode ? fmt(s.codeSent, { email: email.trim() }) : s.resetHint}
              </T>
            </View>
          )}

          {!isCode && (
            <Field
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
            <Field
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
            <Field
              label={mode === 'signin' ? s.password : fmt(mode === 'signup' ? s.passwordNew : s.newPassword, { n: MIN_PASSWORD })}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              textContentType={mode === 'signin' ? 'password' : 'newPassword'}
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          )}

          {error && (
            <T variant="body" color={colors.danger} style={styles.center}>
              {error}
            </T>
          )}

          <PrimaryButton label={label} onPress={submit} disabled={busy || (isCode && code.length < 6)} />

          {mode === 'signin' && (
            <>
              <Link label={s.forgot} onPress={() => go('reset')} />
              <Link label={s.toSignUp} onPress={() => go('signup')} />
            </>
          )}
          {mode === 'signup' && <Link label={s.toSignIn} onPress={() => go('signin')} />}
          {(mode === 'reset' || isCode) && <Link label={s.back} onPress={() => go('signin')} />}

          <T variant="caption" color={colors.textSecondary} style={[styles.center, { marginTop: spacing.md }]}>
            {s.terms}
          </T>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={{ alignSelf: 'center' }}>
      <T variant="label" color={colors.primary}>
        {label}
      </T>
    </Pressable>
  );
}

/** Botão "Continuar com Google" no padrão visual do Google (fundo branco, logo colorido). */
function GoogleButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.google, { opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }]}
    >
      <Svg width={20} height={20} viewBox="0 0 48 48">
        <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </Svg>
      <T style={styles.googleText}>{s.google}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg },
  brand: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg },
  logo: { fontSize: 48, letterSpacing: -1.5 },
  center: { textAlign: 'center' },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  orLine: { flex: 1, height: 1, backgroundColor: colors.border },
  google: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  googleText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
});
