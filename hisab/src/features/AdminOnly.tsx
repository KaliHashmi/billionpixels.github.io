import { Stack } from 'expo-router';
import { useT } from '../i18n';
import { EmptyState } from '../ui/components';

/** What other roles see on an administrator's page. The title is set here too: without one, the header shows the page's address. */
export function AdminOnly({ title }: { title: string }) {
  const { t } = useT();
  return (
    <>
      <Stack.Screen options={{ title }} />
      <EmptyState icon="lock-closed-outline" title={t('Administrators only')} />
    </>
  );
}
