import { router } from 'expo-router';
import { useMemo } from 'react';
import { useBooks, useStore } from '../../data/store';
import { isAdmin } from '../../domain/auth';
import { chequeRegister } from '../../domain/management';
import { useT } from '../../i18n';
import { MenuHeading, MenuItem, Screen } from '../../ui/components';

export default function AccountingMenu() {
  const s = useBooks();
  const { user } = useStore();
  const admin = isAdmin(user?.role);
  const { t } = useT();
  const toReconcile = useMemo(() => s.statementLines.filter((l) => !l.reconciled).length, [s.statementLines]);
  const pendingCheques = useMemo(() => chequeRegister(s).filter((c) => c.status === 'pending').length, [s]);
  const bank = s.journals.find((j) => j.type === 'bank' && j.active);
  return (
    <Screen contentStyle={{ padding: 0, gap: 0 }}>
      <MenuHeading>{t('Daily Operations')}</MenuHeading>
      <MenuItem icon="wallet-outline" title={t('Cash & Bank Book')} subtitle={t('All cash and bank transactions')} onPress={() => router.push('/cashbook')} />
      <MenuItem icon="git-compare-outline" title={t('Bank Reconciliation')} count={toReconcile} onPress={() => router.push({ pathname: '/bank', params: { journalId: bank?.id } })} />
      <MenuItem icon="card-outline" title={t('Cheques')} subtitle={t('Issued, received and pending clearance')} count={pendingCheques} onPress={() => router.push('/cheques')} />
      <MenuItem icon="lock-closed-outline" title={t('Daily Cash Closing')} subtitle={t('Cash count and card settlement')} onPress={() => router.push('/cash-closing')} />
      <MenuHeading>{t('Accounting')}</MenuHeading>
      <MenuItem icon="journal-outline" title={t('Journal Entries')} onPress={() => router.push({ pathname: '/moves', params: { type: 'entry' } })} />
      <MenuItem icon="reorder-four-outline" title={t('Journal Items')} onPress={() => router.push('/items')} />
      <MenuItem icon="people-circle-outline" title={t('Payroll')} subtitle={t('Monthly salaries & social insurance')} onPress={() => router.push('/payroll')} />
      <MenuItem icon="id-card-outline" title={t('Employees')} onPress={() => router.push('/config/employees')} />
      <MenuItem icon="car-outline" title={t('Assets')} subtitle={t('Fixed assets & depreciation')} onPress={() => router.push('/assets')} />
      <MenuItem icon="trending-up-outline" title={t('Budgets')} onPress={() => router.push('/budgets')} />
      <MenuItem icon="document-attach-outline" title={t('VAT Return')} subtitle={t('VAT report & tax closing')} onPress={() => router.push('/tax-return')} />
      <MenuHeading>{t('Setup')}</MenuHeading>
      <MenuItem icon="settings-outline" title={t('Settings')} subtitle={t(admin ? 'Company, users, accounts, taxes, backup' : 'Language, company details, accounts, taxes')} onPress={() => router.push('/settings')} />
    </Screen>
  );
}
