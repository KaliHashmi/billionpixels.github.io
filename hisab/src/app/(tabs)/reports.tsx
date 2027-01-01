import { router } from 'expo-router';
import { Fragment } from 'react';
import { useT } from '../../i18n';
import { IconName, MenuHeading, MenuItem, Screen } from '../../ui/components';

type Item = [id: string, label: string, icon: IconName, preset?: string];

/** By subject, each report once. Everyday reports open on this month, the accountant's on the whole year. */
const GROUPS: [title: string, items: Item[]][] = [
  ['Customers and Vendors', [
    ['customer-outstanding', 'Customer Outstanding', 'people-outline', 'this_month'],
    ['supplier-outstanding', 'Supplier Outstanding', 'business-outline', 'this_month'],
    ['aged-receivable', 'Aged Receivable', 'hourglass-outline'],
    ['aged-payable', 'Aged Payable', 'hourglass-outline'],
    ['pending', 'Pending Collections & Payments', 'time-outline', 'this_month'],
    ['unallocated', 'Unallocated Receipts & Payments', 'help-circle-outline', 'this_month'],
    ['partner-ledger', 'Partner Ledger', 'person-outline'],
  ]],
  ['Cash and Bank', [
    ['cash-position', 'Bank & Cash Balance', 'wallet-outline', 'this_month'],
    ['cheques', 'Cheques Issued, Received & Pending', 'card-outline', 'this_month'],
    ['bank-reconciliation', 'Bank Reconciliation', 'git-compare-outline', 'this_month'],
    ['cash-flow', 'Cash Flow Statement', 'water-outline', 'this_month'],
  ]],
  ['Profit and Position', [
    ['profit-loss', 'Profit and Loss', 'trending-up-outline', 'this_month'],
    ['balance-sheet', 'Balance Sheet', 'scale-outline', 'this_month'],
    ['executive-summary', 'Executive Summary', 'briefcase-outline'],
    ['expenses', 'Expense Report', 'pricetags-outline', 'this_month'],
    ['budget', 'Budget vs. Actual', 'stats-chart-outline', 'this_month'],
  ]],
  ['VAT and Payroll', [
    ['vat', 'VAT Report', 'document-attach-outline', 'this_month'],
    ['payroll', 'Payroll Report', 'people-circle-outline', 'this_month'],
  ]],
  ['For the Accountant', [
    ['trial-balance', 'Trial Balance', 'grid-outline'],
    ['general-ledger', 'General Ledger', 'book-outline'],
    ['journal-audit', 'Journal Audit', 'search-outline'],
    ['analytic', 'Analytic Report', 'pie-chart-outline'],
  ]],
];

export default function ReportsMenu() {
  const { t } = useT();
  return (
    <Screen contentStyle={{ padding: 0, gap: 0 }}>
      {GROUPS.map(([title, items]) => (
        <Fragment key={title}>
          <MenuHeading>{t(title)}</MenuHeading>
          {items.map(([id, label, icon, preset]) => (
            <MenuItem key={id} icon={icon} title={t(label)} onPress={() => router.push({ pathname: '/reports/[report]', params: { report: id, preset } })} />
          ))}
        </Fragment>
      ))}
    </Screen>
  );
}
