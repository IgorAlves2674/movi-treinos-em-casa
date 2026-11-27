import { Redirect } from 'expo-router';

/**
 * Volta do login com Google (movi://auth/callback). Quem termina o login é
 * `signInWithGoogle`; esta rota só existe para o link não cair numa tela de erro.
 */
export default function AuthCallback() {
  return <Redirect href="/" />;
}
