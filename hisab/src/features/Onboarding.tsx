import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ENV } from '../config/env';
import { migrate } from '../data/persistence';
import { randomBytes, useStore } from '../data/store';
import { addUser } from '../domain/auth';
import { acceptTerms, needsTermsAcceptance } from '../domain/legal';
import { DEMO_ACCEPTED_BY } from '../domain/branding';
import { createDemoCompany } from '../domain/seed';
import { COUNTRIES, createCompany, CURRENCIES } from '../domain/template';
import { useT } from '../i18n';
import { monthName } from '../i18n/translate';
import { pickTextFile, readBackup } from '../services/files';
import { Button, Card, Screen } from '../ui/components';
import { confirm as confirmDialog, notify } from '../ui/dialog';
import { NumberField, Segmented, SelectField, TextField } from '../ui/fields';
import { NewPasswordFields } from './Auth';
import { restoreSummary } from './restoreSummary';
import { colors, space } from '../ui/theme';
import { LegalLinks, TermsConsent } from '../ui/LegalLinks';

/** `onBackToDemo`: set when the demo company is still on the device, so the visitor can go back to it. */
export default function Onboarding({ onBackToDemo }: { onBackToDemo?: () => void }) {
  const { replace, startSession } = useStore();
  const { t, lang, setLang } = useT();
  const [companyName, setCompanyName] = useState('');
  const [country, setCountry] = useState('OM');
  const [currency, setCurrency] = useState('OMR');
  const [vatRate, setVatRate] = useState(5);
  const [lastMonth, setLastMonth] = useState('12');
  const [adminName, setAdminName] = useState('');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);

  /** Every way into the app needs the terms accepted first; the acceptance is recorded in the company. */
  const mustAgree = () => {
    if (!agreed) notify(t('Terms of Use'), t('Please accept the Terms of Use and the Privacy Policy to continue.'));
    return !agreed;
  };

  const saveFailed = (e: unknown) => notify(t('Saving failed'), String(e));

  const chooseCountry = (code: string) => {
    const c = COUNTRIES.find((x) => x.code === code);
    setCountry(code);
    if (c) {
      setCurrency(c.currency);
      setVatRate(c.vatRate);
    }
  };

  const create = () => {
    if (mustAgree()) return;
    if (!companyName.trim()) {
      notify(t('Company name required'), t('Please enter the name of your company.'));
      return;
    }
    if (password !== confirm) {
      notify(t('Passwords do not match'), t('Type the same password twice.'));
      return;
    }
    try {
      const company = createCompany({ companyName: companyName.trim(), currency, vatRate, country, fiscalYearLastMonth: Number(lastMonth) });
      const { state, user } = addUser(company, { username, name: adminName || companyName, role: 'admin', password }, randomBytes);
      startSession(user.id, true);
      replace(acceptTerms(state, { id: user.id, name: `${user.name} (${user.username})` })).catch(saveFailed);
    } catch (e) {
      notify(t('Validation Error'), t(e instanceof Error ? e.message : String(e)));
    }
  };

  const restore = async () => {
    if (mustAgree()) return;
    try {
      const text = await pickTextFile(['application/json', '*/*']);
      if (!text) return;
      const restored = migrate(readBackup(text));
      const question = t('Restore the backup of "{name}"?', { name: restored.settings.companyName });
      if (!(await confirmDialog(t('Restore backup'), `${question}\n\n${restoreSummary(t, restored)}`, t('Restore')))) return;
      await replace(needsTermsAcceptance(restored) ? acceptTerms(restored, { name: 'Accepted on this device when restoring a backup' }) : restored);
    } catch (e) {
      notify(t('Restore failed'), t(e instanceof Error ? e.message : String(e)));
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.primary }} edges={['top']}>
      <Screen>
        <Segmented value={lang} onChange={setLang} options={[{ value: 'en', label: 'English' }, { value: 'ar', label: 'العربية' }]} />
        <View style={{ alignItems: 'center', paddingVertical: space.lg }}>
          <Image source={require('../../assets/icon.png')} style={{ width: 72, height: 72, borderRadius: 16 }} />
          <Text style={{ fontSize: 28, fontWeight: '800', color: colors.primary, marginTop: space.md }}>{t('Hisab')}</Text>
          <Text style={{ color: colors.muted, marginTop: 4, textAlign: 'center' }}>
            {t('Invoicing, bills, bank reconciliation, taxes and financial reports — in your pocket.')}
          </Text>
        </View>
        {onBackToDemo && (
          <>
            <Button title={t('Back to the demo')} icon="flask-outline" variant="secondary" onPress={onBackToDemo} />
            <Text style={{ textAlign: 'center', color: colors.muted, fontSize: 12 }}>{t('The demo stays on this device until you create or restore your own company.')}</Text>
          </>
        )}
        <Card>
          <Text style={{ fontSize: 17, fontWeight: '700', marginBottom: space.md }}>{t('Set up your company')}</Text>
          <TextField label={t('Company Name')} value={companyName} onChange={setCompanyName} required autoCapitalize="words" />
          <SelectField label={t('Country')} value={country} required onChange={(v) => v && chooseCountry(v)} options={COUNTRIES.map((c) => ({ value: c.code, label: t(c.name) }))} />
          <SelectField
            label={t('Currency')}
            value={currency}
            required
            onChange={(v) => v && setCurrency(v)}
            options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} — ${t(c.name)}` }))}
          />
          <NumberField label={t('Standard VAT rate (%)')} value={vatRate} onChange={setVatRate} />
          <SelectField
            label={t('Fiscal year ends in')}
            value={lastMonth}
            required
            onChange={(v) => v && setLastMonth(v)}
            options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: monthName(lang, i) }))}
          />
          <Text style={{ fontSize: 15, fontWeight: '700', marginVertical: space.sm }}>{t('Administrator account')}</Text>
          <TextField label={t('Your Name')} value={adminName} onChange={setAdminName} />
          <TextField label={t('Username')} value={username} onChange={setUsername} required autoCapitalize="none" />
          <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
          <TermsConsent value={agreed} onChange={setAgreed} />
          <Button title={t('Create Company')} icon="checkmark" onPress={create} />
        </Card>
        <Button title={t('Restore from Backup')} icon="cloud-download-outline" variant="secondary" onPress={restore} />
        {ENV.allowDemoData && !onBackToDemo && (
          <Button title={`${t('Load Demo Company')} (${ENV.label})`} icon="flask-outline" variant="secondary" onPress={() => !mustAgree() && replace(acceptTerms(createDemoCompany(), { name: DEMO_ACCEPTED_BY })).catch(saveFailed)} />
        )}
        <Text style={{ textAlign: 'center', color: colors.muted, fontSize: 12 }}>
          {t('Version')} {ENV.version}
          {ENV.label ? ` · ${ENV.label}` : ''}
        </Text>
        <LegalLinks />
      </Screen>
    </SafeAreaView>
  );
}
