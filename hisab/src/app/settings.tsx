import { router, Stack } from 'expo-router';
import { Text } from 'react-native';
import { ENV } from '../config/env';
import { migrate } from '../data/persistence';
import { useBooks, useStore } from '../data/store';
import { isAdmin } from '../domain/auth';
import { today } from '../domain/utils';
import { restoreSummary } from '../features/restoreSummary';
import { useT } from '../i18n';
import { monthName } from '../i18n/translate';
import { makeBackup, pickTextFile, readBackup, shareTextFile } from '../services/files';
import { Button, ButtonGrid, Card, MenuGroup, MenuItem, Row, Screen, SectionTitle } from '../ui/components';
import { confirm, notify } from '../ui/dialog';
import { Segmented } from '../ui/fields';
import { colors, space } from '../ui/theme';
import { LegalLinks, openLink } from '../ui/LegalLinks';

export default function SettingsScreen() {
  const s = useBooks();
  const { replace, user } = useStore();
  const { t, lang, setLang, fmtDate } = useT();

  const backup = () => shareTextFile(`hisab-backup-${today()}.json`, makeBackup(s), 'application/json').catch((e) => notify(t('Backup failed'), String(e)));

  const restore = async () => {
    try {
      const text = await pickTextFile(['application/json', '*/*']);
      if (!text) return;
      const state = migrate(readBackup(text));
      const question = t('Replace ALL current data with the backup of "{name}"? This cannot be undone.', { name: state.settings.companyName });
      if (await confirm(t('Restore backup'), `${question}\n\n${restoreSummary(t, state, s)}`, t('Restore'), true)) {
        await replace(state);
        router.replace('/');
      }
    } catch (e) {
      notify(t('Restore failed'), t(e instanceof Error ? e.message : String(e)));
    }
  };

  const reset = async () => {
    if (!(await confirm(t('Delete company'), t('This permanently deletes all accounting data on this device. Oman law requires you to keep accounting and VAT records for 10 years: export a backup first and keep it safe.'), t('Delete Everything'), true))) return;
    if (!(await confirm(t('Are you absolutely sure?'), t('All invoices, bills, payments and settings will be erased.'), t('Yes, erase'), true))) return;
    await replace(null).catch((e) => notify(t('Saving failed'), String(e)));
  };

  const language = (
    <Card>
      <SectionTitle>{t('Language')}</SectionTitle>
      <Segmented value={lang} onChange={setLang} options={[{ value: 'en', label: 'English' }, { value: 'ar', label: 'العربية' }]} />
    </Card>
  );
  const account = (
    <MenuGroup>
      <MenuItem icon="person-circle-outline" title={t('My Account')} subtitle={t('Password, sign out')} onPress={() => router.push('/account')} />
    </MenuGroup>
  );
  // Everyone can read these lists; the lists themselves decide who may add or change.
  const setup = (
    <MenuGroup title={t('Accounting Setup')}>
      <MenuItem icon="list-outline" title={t('Chart of Accounts')} onPress={() => router.push('/config/accounts')} />
      <MenuItem icon="book-outline" title={t('Journals')} onPress={() => router.push('/config/journals')} />
      <MenuItem icon="pricetag-outline" title={t('Taxes')} onPress={() => router.push('/config/taxes')} />
      <MenuItem icon="time-outline" title={t('Payment Terms')} onPress={() => router.push('/config/paymentTerms')} />
      <MenuItem icon="pie-chart-outline" title={t('Analytic Accounts')} onPress={() => router.push('/config/analyticAccounts')} />
    </MenuGroup>
  );
  const about = (
    <Card>
      <SectionTitle>{t('About')}</SectionTitle>
      <Row label={t('Version')} value={ENV.version} />
      {!ENV.isProduction && (
        <>
          <Row label={t('Environment')} value={ENV.variant} valueStyle={{ color: ENV.bannerColor, fontWeight: '700' }} />
          <Row label={t('Database')} value={ENV.databaseName} />
        </>
      )}
      <Row label={t('Records')} value={`${s.moves.length} ${t('entries')} · ${s.partners.length} ${t('contacts')}`} />
      {!!s.settings.termsAcceptance && (
        <Row label={t('Terms accepted')} value={`${fmtDate(s.settings.termsAcceptance.acceptedAt.slice(0, 10))} · ${s.settings.termsAcceptance.acceptedBy}`} />
      )}
      <Row label={t('Open-source licences')} value="›" onPress={() => openLink(ENV.links.licenses)} />
      <LegalLinks />
    </Card>
  );

  // Accountants and the owner choose the app's language and read the company's details; only administrators change those.
  if (!isAdmin(user?.role)) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('Settings') }} />
        {language}
        {account}
        <Card>
          <SectionTitle>{t('Company')}</SectionTitle>
          <Text style={{ color: colors.muted, marginBottom: space.sm }}>{t('Only an administrator can change the company settings.')}</Text>
          <Row label={t('Company Name')} value={s.settings.companyName} />
          {!!s.settings.companyTaxId && <Row label={t('VAT Registration Number (VATIN)')} value={s.settings.companyTaxId} />}
          <Row label={t('Currency')} value={`${s.settings.currency} (${s.settings.decimals} ${t('decimals')})`} />
          <Row label={t('Fiscal Year Ends')} value={monthName(lang, s.settings.fiscalYearLastMonth - 1)} />
          {!!s.settings.lockDate && <Row label={t('Lock Dates')} value={fmtDate(s.settings.lockDate)} />}
        </Card>
        {setup}
        {about}
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: t('Settings') }} />
      {language}
      {account}
      <MenuGroup title={t('Company')}>
        <MenuItem icon="business-outline" title={t('Company Settings')} subtitle={t('Name, address, VAT, lock dates, payroll')} onPress={() => router.push('/company')} />
        <MenuItem icon="ribbon-outline" title={t('Stamp & Signature')} subtitle={t('Printed on every PDF: invoices, vouchers, reports')} onPress={() => router.push('/stamp')} />
        <MenuItem icon="people-outline" title={t('Users & Access')} onPress={() => router.push('/users')} />
        <MenuItem icon="reader-outline" title={t('Audit Log')} subtitle={t('Who cancelled, corrected or edited what, and when')} onPress={() => router.push('/audit')} />
      </MenuGroup>
      {setup}

      <Card>
        <SectionTitle>{t('Data')}</SectionTitle>
        <Text style={{ color: colors.muted, marginBottom: space.md }}>
          {t('Your books are stored on this device. Export a backup regularly and keep it somewhere safe (email, Drive, iCloud). Oman law requires you to keep accounting and VAT records (invoices, credit notes, ledgers) for 10 years.')} {t('The backup file holds all your books and is not encrypted: anyone who has the file can read them, so share it only with people you trust.')}
        </Text>
        <ButtonGrid>
          <Button small variant="secondary" title={t('Export Backup')} icon="cloud-upload-outline" onPress={backup} />
          <Button small variant="secondary" title={t('Restore Backup')} icon="cloud-download-outline" onPress={restore} />
        </ButtonGrid>
        <Button small variant="dangerQuiet" title={t('Delete Company')} icon="trash-outline" onPress={reset} style={{ marginTop: space.lg }} />
      </Card>

      {about}
    </Screen>
  );
}
