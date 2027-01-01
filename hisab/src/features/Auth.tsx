import * as LocalAuthentication from 'expo-local-authentication';
import { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ENV } from '../config/env';
import { storage } from '../data/storage';
import { KEEP_SIGNED_IN_PREF, randomBytes, useStore } from '../data/store';
import { addUser, changePassword, MIN_PASSWORD_LENGTH } from '../domain/auth';
import { isDemoCompany } from '../domain/branding';
import { AccountingError } from '../domain/types';
import { useT } from '../i18n';
import { Button, Card, Screen } from '../ui/components';
import { confirm as confirmDialog, notify } from '../ui/dialog';
import { Segmented, SwitchField, TextField } from '../ui/fields';
import { colors, space } from '../ui/theme';
import { LegalLinks, TermsConsent } from '../ui/LegalLinks';
import { acceptTerms } from '../domain/legal';

export const BIOMETRIC_PREF = `biometric:${ENV.databaseName}`;

function Shell({ children }: { children: React.ReactNode }) {
  const { t, lang, setLang } = useT();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.primary }} edges={['top']}>
      <Screen>
        <Segmented value={lang} onChange={setLang} options={[{ value: 'en', label: 'English' }, { value: 'ar', label: 'العربية' }]} />
        <View style={{ alignItems: 'center', paddingVertical: space.lg }}>
          <Image source={require('../../assets/icon.png')} style={{ width: 64, height: 64, borderRadius: 14 }} />
          <Text style={{ fontSize: 26, fontWeight: '800', color: colors.primary, marginTop: space.sm }}>{t('Hisab')}</Text>
          {!!ENV.label && <Text style={{ color: ENV.bannerColor, fontWeight: '700' }}>{ENV.label}</Text>}
        </View>
        {children}
        <LegalLinks />
      </Screen>
    </SafeAreaView>
  );
}

/** Password field pair with the shared validation message. */
export function NewPasswordFields({ password, confirm, onPassword, onConfirm }: { password: string; confirm: string; onPassword: (v: string) => void; onConfirm: (v: string) => void }) {
  const { t } = useT();
  return (
    <>
      <TextField label={t('Password')} value={password} onChange={onPassword} secure required autoCapitalize="none" />
      <TextField label={t('Confirm Password')} value={confirm} onChange={onConfirm} secure required autoCapitalize="none" />
      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: space.md }}>{t('At least {n} characters, with letters and numbers.', { n: MIN_PASSWORD_LENGTH })}</Text>
    </>
  );
}

export function LoginScreen() {
  const { login, startSession, state, replace } = useStore();
  const { t } = useT();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [bioUser, setBioUser] = useState<string | null>(null);
  const [keep, setKeep] = useState(true);
  const changeKeep = (v: boolean) => {
    setKeep(v);
    storage.setPref(KEEP_SIGNED_IN_PREF, v ? '1' : '0').catch(() => undefined);
  };

  // Once per visit: prefill the last user and offer biometric unlock if this device enabled it.
  const users = state?.users;
  useEffect(() => {
    storage.getPref('lastUser').then((u) => u && setUsername((cur) => cur || u)).catch(() => undefined);
    storage.getPref(KEEP_SIGNED_IN_PREF).then((v) => v === '0' && setKeep(false)).catch(() => undefined);
    (async () => {
      const id = await storage.getPref(BIOMETRIC_PREF);
      if (!id || !users?.some((u) => u.id === id && u.active)) return;
      if ((await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())) setBioUser(id);
    })().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (typed: string) => {
    setBusy(true);
    // Let the spinner render before the (CPU-bound) password check.
    setTimeout(() => {
      const err = login(username, typed, keep);
      setBusy(false);
      if (err) {
        setError(t(err));
        setPassword('');
      }
    }, 30);
  };

  const biometric = async () => {
    const res = await LocalAuthentication.authenticateAsync({ promptMessage: t('Unlock Hisab'), cancelLabel: t('Cancel') });
    if (res.success && bioUser) startSession(bioUser, keep);
  };

  const demo = ENV.allowDemoData && !!state && isDemoCompany(state);
  const leaveDemo = async () => {
    if (!(await confirmDialog(t('Leave the demo?'), t('The demo company and anything you added to it will be erased from this device. Then you can register your own company.'), t('Leave the demo'), true))) return;
    await replace(null).catch((e) => notify(t('Saving failed'), String(e)));
  };

  return (
    <Shell>
      <Card>
        <Text style={{ fontSize: 17, fontWeight: '700', marginBottom: space.md }}>{t('Sign in')}</Text>
        <Text style={{ color: colors.muted, marginBottom: space.md }}>{state?.settings.companyName}</Text>
        <TextField label={t('Username')} value={username} onChange={setUsername} autoCapitalize="none" />
        <TextField label={t('Password')} value={password} onChange={setPassword} secure autoCapitalize="none" onSubmit={submit} />
        <SwitchField label={t('Keep me signed in')} value={keep} onChange={changeKeep} />
        {!!error && <Text style={{ color: colors.danger, marginBottom: space.md }}>{error}</Text>}
        <Button title={t(busy ? 'Signing in…' : 'Sign in')} icon="log-in-outline" onPress={() => submit(password)} disabled={busy || !username || !password} />
        {bioUser && <Button title={t('Unlock with Face ID / fingerprint')} icon="finger-print-outline" variant="secondary" onPress={biometric} style={{ marginTop: space.sm }} />}
      </Card>
      {demo && (
        <>
          <Text style={{ textAlign: 'center', color: colors.muted }}>{t('Demo login: admin / demo1234')}</Text>
          <Button title={t('Leave the demo and register my company')} icon="business-outline" variant="secondary" onPress={leaveDemo} />
        </>
      )}
      <Text style={{ textAlign: 'center', color: colors.muted, fontSize: 12 }}>{t('Forgot your password? Ask your administrator to reset it.')}</Text>
    </Shell>
  );
}

/** For books created before user accounts existed: create the first administrator. */
export function CreateAdminScreen() {
  const { runWith, startSession, state } = useStore();
  const { t } = useT();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const submit = () => {
    if (password !== confirm) return notify(t('Passwords do not match'), t('Type the same password twice.'));
    const id = runWith((s) => {
      const r = addUser(s, { username, name, role: 'admin', password }, randomBytes);
      return { state: r.state, value: r.user.id };
    });
    if (id) startSession(id, true);
  };
  return (
    <Shell>
      <Card>
        <Text style={{ fontSize: 17, fontWeight: '700', marginBottom: space.sm }}>{t('Create the administrator account')}</Text>
        <Text style={{ color: colors.muted, marginBottom: space.md }}>{t('{company} needs an administrator. This account manages users and settings.', { company: state?.settings.companyName ?? '' })}</Text>
        <TextField label={t('Your Name')} value={name} onChange={setName} required />
        <TextField label={t('Username')} value={username} onChange={setUsername} required autoCapitalize="none" />
        <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
        <Button title={t('Create Account')} icon="checkmark" onPress={submit} />
      </Card>
    </Shell>
  );
}

/** Shown after an administrator reset the password, and from the account screen. */
export function ChangePasswordForm({ onDone, forced }: { onDone?: () => void; forced?: boolean }) {
  const { run, user, logout } = useStore();
  const { t } = useT();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  if (!user) return null;
  const submit = () => {
    if (password !== confirm) return notify(t('Passwords do not match'), t('Type the same password twice.'));
    try {
      if (run((s) => changePassword(s, user.id, current, password, randomBytes), { allowReadOnly: true, audit: { action: 'Changed own password', ref: user.username } })) {
        notify(t('Password changed'), t('Use your new password next time you sign in.'));
        setCurrent('');
        setPassword('');
        setConfirm('');
        onDone?.();
      }
    } catch (e) {
      if (e instanceof AccountingError) notify(t('Validation Error'), t(e.message));
    }
  };
  return (
    <Card>
      <Text style={{ fontSize: 17, fontWeight: '700', marginBottom: space.sm }}>{t('Change Password')}</Text>
      {forced && <Text style={{ color: colors.warning, marginBottom: space.md }}>{t('Your password was reset. Choose a new password to continue.')}</Text>}
      <TextField label={t(forced ? 'Temporary Password' : 'Current Password')} value={current} onChange={setCurrent} secure autoCapitalize="none" />
      <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
      <Button title={t('Change Password')} icon="key-outline" onPress={submit} />
      {forced && <Button title={t('Sign out')} variant="ghost" onPress={logout} style={{ marginTop: space.sm }} />}
    </Card>
  );
}

export function ForcePasswordChangeScreen() {
  return (
    <Shell>
      <ChangePasswordForm forced />
    </Shell>
  );
}

/** Shown to an administrator when the company has not accepted the current Terms of Use (new install of an old backup, or new terms). */
export function TermsGateScreen() {
  const { run, user } = useStore();
  const { t } = useT();
  const [agreed, setAgreed] = useState(false);
  const accept = () => {
    if (!agreed) return notify(t('Terms of Use'), t('Please accept the Terms of Use and the Privacy Policy to continue.'));
    if (user) run((s) => acceptTerms(s, { id: user.id, name: `${user.name} (${user.username})` }));
  };
  return (
    <Shell>
      <Card>
        <Text style={{ fontSize: 17, fontWeight: '700', marginBottom: space.sm }}>{t('Terms of Use')}</Text>
        <Text style={{ color: colors.text }}>{t('Our Terms of Use and Privacy Policy are new or have changed. Please read them and accept them for your company to continue.')}</Text>
        <TermsConsent value={agreed} onChange={setAgreed} />
        <Button title={t('Continue')} icon="checkmark" onPress={accept} />
      </Card>
    </Shell>
  );
}
