import * as Haptics from 'expo-haptics';

/**
 * Vibração curta: 'done' no fim de uma contagem, 'tick' nos toques e 'select' ao
 * escolher uma opção ou girar uma roleta. No navegador não faz nada.
 */
export function buzz(kind: 'tick' | 'done' | 'select' = 'done'): void {
  const p =
    kind === 'done'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : kind === 'select'
        ? Haptics.selectionAsync()
        : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  p.catch(() => undefined);
}
