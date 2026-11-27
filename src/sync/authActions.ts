/**
 * Ações de login (etapa 11): e-mail e senha, criar conta, recuperar a senha por
 * código, Google e sair. Os erros voltam como texto pronto para mostrar.
 *
 * Confirmação de cadastro e recuperação de senha usam um código de 6 dígitos
 * enviado por e-mail (sem link), para não depender de abrir o app por link.
 */
import type { AuthError } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import type { SQLiteDatabase } from 'expo-sqlite';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { clearLocalData } from '@/db/localData';
import { strings } from '@/i18n';
import { supabase } from '@/lib/supabase';

const e = strings.login.errors;

export type AuthResult = { ok: true } | { ok: false; error: string };
/** Criar conta: entrou direto ou precisa confirmar o e-mail com o código. */
export type SignUpResult = { ok: true; needsCode: boolean } | { ok: false; error: string };

export const MIN_PASSWORD = 6;

/** Erro do Supabase → mensagem em português. */
function message(err: AuthError | Error | null | undefined): string {
  const code = (err as AuthError | undefined)?.code ?? '';
  const msg = err?.message ?? '';
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) return e.invalidCredentials;
  if (code === 'email_not_confirmed') return e.emailNotConfirmed;
  if (code === 'user_already_exists' || code === 'email_exists' || /already registered/i.test(msg)) return e.alreadyExists;
  if (code === 'weak_password' || /password should be/i.test(msg)) return e.weakPassword;
  if (code === 'otp_expired' || /token has expired|invalid/i.test(msg)) return e.invalidCode;
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || /rate limit/i.test(msg))
    return e.rateLimit;
  if (code === 'email_address_invalid' || /invalid email|email address .* invalid/i.test(msg)) return e.invalidEmail;
  if (/network|fetch|failed to fetch/i.test(msg)) return e.network;
  return e.generic;
}

const clean = (email: string) => email.trim().toLowerCase();
const noClient = { ok: false as const, error: e.generic };

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  if (!supabase) return noClient;
  try {
    const { error } = await supabase.auth.signInWithPassword({ email: clean(email), password });
    return error ? { ok: false, error: message(error) } : { ok: true };
  } catch (err) {
    return { ok: false, error: message(err as Error) };
  }
}

export async function signUpWithEmail(email: string, password: string): Promise<SignUpResult> {
  if (!supabase) return noClient;
  try {
    const { data, error } = await supabase.auth.signUp({ email: clean(email), password });
    if (error) return { ok: false, error: message(error) };
    // Com "Confirm email" ligado no Supabase, a sessão só vem depois do código.
    return { ok: true, needsCode: !data.session };
  } catch (err) {
    return { ok: false, error: message(err as Error) };
  }
}

/** Confirma o cadastro com o código do e-mail (entra na conta). */
export async function confirmSignUp(email: string, code: string): Promise<AuthResult> {
  if (!supabase) return noClient;
  try {
    const { error } = await supabase.auth.verifyOtp({ email: clean(email), token: code.trim(), type: 'email' });
    return error ? { ok: false, error: message(error) } : { ok: true };
  } catch (err) {
    return { ok: false, error: message(err as Error) };
  }
}

/** Esqueci a senha: envia o código para o e-mail. */
export async function sendPasswordResetCode(email: string): Promise<AuthResult> {
  if (!supabase) return noClient;
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(clean(email));
    return error ? { ok: false, error: message(error) } : { ok: true };
  } catch (err) {
    return { ok: false, error: message(err as Error) };
  }
}

/** Código do e-mail + senha nova: entra na conta já com a senha trocada. */
export async function resetPasswordWithCode(email: string, code: string, newPassword: string): Promise<AuthResult> {
  if (!supabase) return noClient;
  try {
    const { error } = await supabase.auth.verifyOtp({ email: clean(email), token: code.trim(), type: 'recovery' });
    if (error) return { ok: false, error: message(error) };
    const res = await supabase.auth.updateUser({ password: newPassword });
    return res.error ? { ok: false, error: message(res.error) } : { ok: true };
  } catch (err) {
    return { ok: false, error: message(err as Error) };
  }
}

/**
 * Entrar com Google. No celular abre uma janela do navegador dentro do app e
 * volta com um código, trocado pela sessão. No navegador (testes), a página vai
 * para o Google e volta para /login, que termina o login (`finishWebGoogleLogin`).
 */
export async function signInWithGoogle(): Promise<AuthResult | { ok: false; cancelled: true }> {
  if (!supabase) return noClient;
  try {
    if (Platform.OS === 'web') {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/login` },
      });
      return error ? { ok: false, error: message(error) } : { ok: true };
    }
    const redirectTo = Linking.createURL('auth/callback');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error || !data.url) return { ok: false, error: message(error) };
    const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (res.type !== 'success') return { ok: false, cancelled: true };
    const params = Linking.parse(res.url).queryParams ?? {};
    const code = typeof params.code === 'string' ? params.code : null;
    if (!code) return { ok: false, error: e.generic };
    const ex = await supabase.auth.exchangeCodeForSession(code);
    return ex.error ? { ok: false, error: message(ex.error) } : { ok: true };
  } catch (err) {
    return { ok: false, error: message(err as Error) };
  }
}

/** Navegador: volta do Google com ?code= na URL. */
export async function finishWebGoogleLogin(): Promise<AuthResult | null> {
  if (!supabase || Platform.OS !== 'web') return null;
  const code = new URLSearchParams(window.location.search).get('code');
  if (!code) return null;
  window.history.replaceState(null, '', window.location.pathname);
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return error ? { ok: false, error: message(error) } : { ok: true };
}

/** Sair: encerra a sessão e apaga os dados deste celular (os da conta ficam no servidor). */
export async function signOut(db: SQLiteDatabase): Promise<void> {
  if (supabase) await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
  await clearLocalData(db);
}
