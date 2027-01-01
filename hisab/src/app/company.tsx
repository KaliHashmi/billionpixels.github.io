import { Stack } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { useBooks, useStore } from '../data/store';
import { isAdmin } from '../domain/auth';
import { COUNTRIES } from '../domain/template';
import { Settings } from '../domain/types';
import { isValidISODate, today } from '../domain/utils';
import { accountOptions, taxOptions, termOptions } from '../features/entities';
import { Refused } from '../features/Refused';
import { useT } from '../i18n';
import { monthName } from '../i18n/translate';
import { Button, Card, Row, Screen, SectionTitle } from '../ui/components';
import { notify } from '../ui/dialog';
import { DateField, NumberField, SelectField, SwitchField, TextField } from '../ui/fields';
import { colors, space } from '../ui/theme';

type AccountKey = { [K in keyof Settings]-?: Settings[K] extends string ? K : never }[keyof Settings];

/** The company's own settings: who it is, VAT, lock dates, payroll rates and the accounts Hisab posts to. Administrators only. */
export default function CompanySettingsScreen() {
  const s = useBooks();
  const { run, user } = useStore();
  const { t, lang } = useT();
  const [form, setForm] = useState<Settings>(s.settings);
  const set = (patch: Partial<Settings>) => setForm({ ...form, ...patch });
  const [lockOn, setLockOn] = useState(!!s.settings.lockDate);

  const save = () => {
    for (const d of [form.lockDate, form.taxLockDate]) {
      if (d && !isValidISODate(d)) return notify(t('Invalid date'), t('Lock dates must use the YYYY-MM-DD format.'));
    }
    if (!form.companyName.trim()) return notify(t('Missing field'), t('Company name is required.'));
    if (form.country === 'OM' && form.vatRegistered && form.companyTaxId && !/^OM\d{10}$/i.test(form.companyTaxId.replace(/\s/g, ''))) {
      notify(t('Check your VATIN'), t('Omani VAT numbers usually look like OM followed by 10 digits (e.g. OM1100000000).'));
    }
    if (run((st) => ({ ...st, settings: { ...form, lockDate: lockOn ? form.lockDate : undefined } }), { requires: 'admin' })) notify(t('Saved'), t('Settings updated.'));
  };

  const accountField = (label: string, key: AccountKey, filter?: Parameters<typeof accountOptions>[1]) => (
    <SelectField label={t(label)} required value={form[key] as string} options={accountOptions(s, filter, t)} onChange={(v) => v && set({ [key]: v } as Partial<Settings>)} />
  );

  if (!isAdmin(user?.role)) return <Refused title={t('Company Settings')} />;

  return (
    <Screen>
      <Stack.Screen options={{ title: t('Company Settings') }} />
      <Card>
        <SectionTitle>{t('Company')}</SectionTitle>
        <TextField label={t('Company Name')} value={form.companyName} onChange={(v) => set({ companyName: v })} required />
        <TextField label={t('Company Name (Arabic)')} value={form.companyNameAr} onChange={(v) => set({ companyNameAr: v })} />
        <TextField label={t('Address')} value={form.companyAddress} onChange={(v) => set({ companyAddress: v })} multiline />
        <TextField label={t('Email')} value={form.companyEmail} onChange={(v) => set({ companyEmail: v })} keyboardType="email-address" autoCapitalize="none" />
        <TextField label={t('Phone')} value={form.companyPhone} onChange={(v) => set({ companyPhone: v })} keyboardType="phone-pad" />
        <SelectField label={t('Country')} value={form.country} allowClear={false} options={COUNTRIES.map((c) => ({ value: c.code, label: t(c.name) }))} onChange={(v) => v && set({ country: v })} />
        <Row label={t('Currency')} value={`${form.currency} (${form.decimals} ${t('decimals')})`} />
        <TextField label={t('Currency Symbol')} value={form.currencySymbol} onChange={(v) => set({ currencySymbol: v })} />
        <SelectField
          label={t('Fiscal Year Ends')}
          value={String(form.fiscalYearLastMonth)}
          allowClear={false}
          options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: monthName(lang, i) }))}
          onChange={(v) => v && set({ fiscalYearLastMonth: Number(v) })}
        />
        <TextField label={t('Invoice Footer')} value={form.invoiceFooter} onChange={(v) => set({ invoiceFooter: v })} multiline />
      </Card>

      <Card>
        <SectionTitle>{t('VAT')}</SectionTitle>
        <SwitchField label={t('VAT registered')} value={form.vatRegistered} onChange={(v) => set({ vatRegistered: v })} hint={t('Invoices are printed as "Tax Invoice" with your VATIN.')} />
        <TextField label={t('VAT Registration Number (VATIN)')} value={form.companyTaxId} onChange={(v) => set({ companyTaxId: v.toUpperCase() })} autoCapitalize="characters" />
        <SelectField label={t('Default Sales Tax')} value={form.defaultSaleTaxId} options={taxOptions(s, 'sale', t)} onChange={(v) => set({ defaultSaleTaxId: v })} />
        <SelectField label={t('Default Purchase Tax')} value={form.defaultPurchaseTaxId} options={taxOptions(s, 'purchase', t)} onChange={(v) => set({ defaultPurchaseTaxId: v })} />
        {form.country === 'OM' && form.vatRegistered && (
          <Text style={{ color: colors.warning, fontWeight: '600', marginTop: space.sm }}>
            {t('E-invoicing (Fawtara): VAT-registered businesses must issue invoices through a Tax Authority approved e-invoicing provider from 1 April 2027 (annual supplies above OMR 5 million) or 1 October 2027 (all others), or earlier if the Tax Authority selected you. Hisab is not an approved e-invoicing provider yet: from your date, issue tax invoices through an approved provider.')}
          </Text>
        )}
      </Card>

      <Card>
        <SectionTitle>{t('Lock Dates')}</SectionTitle>
        <Text style={{ color: colors.muted, marginVertical: space.sm }}>{t('Prevent any change to entries on or before these dates, e.g. after closing a month or filing a VAT return.')}</Text>
        <SwitchField
          label={t('Lock entries')}
          value={lockOn}
          onChange={(v) => {
            setLockOn(v);
            if (v && !form.lockDate) set({ lockDate: today() });
          }}
        />
        {lockOn && <DateField optional label={t('Lock Date')} value={form.lockDate ?? ''} onChange={(v) => set({ lockDate: v || undefined })} />}
        <DateField optional label={t('VAT Lock Date')} value={form.taxLockDate ?? ''} onChange={(v) => set({ taxLockDate: v || undefined })} />
        <Text style={{ color: colors.muted, fontSize: 12 }}>{t('Set automatically when closing a VAT period')}</Text>
      </Card>

      <Card>
        <SectionTitle>{t('Payroll')}</SectionTitle>
        <Text style={{ color: colors.muted, marginVertical: space.sm }}>
          {t('Social Protection Fund contributions, in % of the contribution wage (gross salary up to the ceiling). Rates change by law: confirm them with the Social Protection Fund before running payroll.')}
        </Text>
        <Text style={{ color: form.siRatesCheckedOn ? colors.muted : colors.warning, marginBottom: space.sm, fontWeight: '600' }}>
          {form.siRatesCheckedOn ? t('Rates last checked: {date}', { date: form.siRatesCheckedOn }) : t('These rates have not been checked against the current law. Review them now.')}
        </Text>
        <NumberField label={t('Omani employee contribution (%)')} value={form.siEmployeeRate} onChange={(v) => set({ siEmployeeRate: v })} />
        <NumberField label={t('Omani employer contribution (%)')} value={form.siEmployerRate} onChange={(v) => set({ siEmployerRate: v })} />
        <NumberField label={t('Expatriate employer contribution (%)')} value={form.siExpatEmployerRate ?? 0} onChange={(v) => set({ siExpatEmployerRate: v })} />
        <NumberField label={t('Contribution wage ceiling (OMR, 0 = none)')} value={form.siWageCeiling ?? 0} onChange={(v) => set({ siWageCeiling: v })} />
        <Button small variant="secondary" icon="checkmark-done-outline" title={t('I have confirmed these rates today')} onPress={() => set({ siRatesCheckedOn: today() })} />
      </Card>

      <Card>
        <SectionTitle>{t('Default Accounts')}</SectionTitle>
        <SelectField label={t('Default Payment Terms')} value={form.defaultPaymentTermId} options={termOptions(s, t)} onChange={(v) => set({ defaultPaymentTermId: v })} />
        {accountField('Receivable Account', 'receivableAccountId', (a) => a.type === 'asset_receivable')}
        {accountField('Payable Account', 'payableAccountId', (a) => a.type === 'liability_payable')}
        {accountField('Outstanding Receipts', 'outstandingReceiptsAccountId', (a) => a.reconcile)}
        {accountField('Outstanding Payments', 'outstandingPaymentsAccountId', (a) => a.reconcile)}
        {accountField('Cheques Under Collection', 'chequesReceivedAccountId', (a) => a.reconcile)}
        {accountField('Cheques Issued - Pending Clearance', 'chequesIssuedAccountId', (a) => a.reconcile)}
        {accountField('Card Payments Clearing', 'cardClearingAccountId', (a) => a.reconcile)}
        {accountField('Cash Over/Short', 'cashDifferenceAccountId')}
        {accountField('VAT Payable', 'taxSettlementAccountId')}
        {accountField('Salaries & Wages', 'salaryExpenseAccountId')}
        {accountField('Social Insurance Expense', 'siExpenseAccountId')}
        {accountField('Salaries Payable', 'salariesPayableAccountId')}
        {accountField('Social Insurance Payable', 'siPayableAccountId')}
        {accountField('Employee Advances', 'employeeAdvancesAccountId')}
      </Card>

      <Button title={t('Save Settings')} icon="checkmark" onPress={save} />
    </Screen>
  );
}
