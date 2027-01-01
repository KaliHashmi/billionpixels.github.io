import { router } from 'expo-router';
import { useMemo } from 'react';
import { useBooks } from '../../data/store';
import { useT } from '../../i18n';
import { MenuHeading, MenuItem, Screen } from '../../ui/components';

export default function VendorsMenu() {
  const s = useBooks();
  const { t } = useT();
  const drafts = useMemo(() => s.moves.filter((m) => m.moveType === 'in_invoice' && m.state === 'draft').length, [s.moves]);
  return (
    <Screen contentStyle={{ padding: 0, gap: 0 }}>
      <MenuHeading>{t('Vendors')}</MenuHeading>
      <MenuItem icon="receipt-outline" title={t('Purchase Invoices')} count={drafts} onPress={() => router.push({ pathname: '/moves', params: { type: 'in_invoice' } })} />
      <MenuItem icon="return-up-forward-outline" title={t('Vendor Credit Notes')} onPress={() => router.push({ pathname: '/moves', params: { type: 'in_refund' } })} />
      <MenuItem icon="arrow-up-circle-outline" title={t('Supplier Payments')} subtitle={t('Payment vouchers')} onPress={() => router.push({ pathname: '/payments', params: { partnerType: 'supplier' } })} />
      <MenuItem icon="cube-outline" title={t('Products')} onPress={() => router.push('/config/products')} />
      <MenuItem icon="business-outline" title={t('Vendors')} onPress={() => router.push({ pathname: '/config/[entity]', params: { entity: 'partners', kind: 'supplier' } })} />
    </Screen>
  );
}
