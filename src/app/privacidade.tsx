import { Stack } from 'expo-router';

import { PlaceholderScreen } from '@/components/PlaceholderScreen';
import { strings } from '@/i18n';

export default function PrivacyScreen() {
  return (
    <>
      <Stack.Screen options={{ title: strings.menu.privacy }} />
      <PlaceholderScreen title={strings.menu.privacy} showTitle={false} />
    </>
  );
}
