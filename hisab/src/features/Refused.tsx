import { Stack } from 'expo-router';
import { useT } from '../i18n';
import { EmptyState } from '../ui/components';

/** What a role sees on a screen it may not use. The title is set here too: without one, the header shows the page's address. */
export function Refused({ title, reason = 'Administrators only' }: { title: string; reason?: 'Administrators only' | 'Read-only access' }) {
  const { t } = useT();
  return (
    <>
      <Stack.Screen options={{ title }} />
      <EmptyState icon="lock-closed-outline" title={t(reason)} />
    </>
  );
}
