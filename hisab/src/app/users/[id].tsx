import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { randomBytes, useBooks, useStore } from '../../data/store';
import { addUser, deleteUser, isAdmin, resetPassword, ROLE_LABELS, updateUser } from '../../domain/auth';
import { UserRole } from '../../domain/types';
import { Refused } from '../../features/Refused';
import { NewPasswordFields } from '../../features/Auth';
import { useT } from '../../i18n';
import { Button, Card, Screen, SectionTitle } from '../../ui/components';
import { confirm as ask, notify } from '../../ui/dialog';
import { SelectField, SwitchField, TextField } from '../../ui/fields';
import { colors, space } from '../../ui/theme';

export default function UserForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useBooks();
  const { run, user: me } = useStore();
  const { t } = useT();
  const existing = s.users.find((u) => u.id === id);
  const [name, setName] = useState(existing?.name ?? '');
  const [username, setUsername] = useState(existing?.username ?? '');
  const [role, setRole] = useState<UserRole>(existing?.role ?? 'accountant');
  const [active, setActive] = useState(existing?.active ?? true);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  if (!isAdmin(me?.role)) return <Refused title={t(id === 'new' ? 'New User' : 'Users & Access')} />;

  const roleOptions = (Object.keys(ROLE_LABELS) as UserRole[]).map((r) => ({ value: r, label: t(ROLE_LABELS[r]) }));

  const save = () => {
    if (!existing && password !== confirm) return notify(t('Passwords do not match'), t('Type the same password twice.'));
    const ok = existing
      ? run((x) => updateUser(x, existing.id, { name, role, active }), { requires: 'admin', audit: { action: 'Changed user', ref: `${existing.username}: ${role}${active ? '' : ', deactivated'}` } })
      : run((x) => addUser(x, { username, name, role, password, mustChangePassword: true }, randomBytes).state, { requires: 'admin', audit: { action: 'Added user', ref: `${username}: ${role}` } });
    if (ok) router.back();
  };

  const reset = () => {
    if (!existing) return;
    if (password !== confirm) return notify(t('Passwords do not match'), t('Type the same password twice.'));
    if (run((x) => resetPassword(x, existing.id, password, randomBytes), { requires: 'admin', audit: { action: 'Reset password', ref: existing.username } })) {
      setPassword('');
      setConfirm('');
      notify(t('Password reset'), t('Give the temporary password to {name}. They must change it at the next sign-in.', { name: existing.name }));
    }
  };

  const remove = async () => {
    if (!existing) return;
    const sure = await ask(
      t('Delete user'),
      t('Permanently delete {name} and their sign-in? The books they recorded are kept. This cannot be undone.', { name: existing.name }),
      t('Delete'),
      true,
    );
    if (sure && run((x) => deleteUser(x, existing.id, me?.id), { requires: 'admin', audit: { action: 'Deleted user', ref: existing.username } })) router.back();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? existing.name : t('New User') }} />
      <Card>
        <TextField label={t('Full Name')} value={name} onChange={setName} required />
        <TextField label={t('Username')} value={username} onChange={setUsername} required autoCapitalize="none" editable={!existing} />
        <SelectField label={t('Role')} value={role} allowClear={false} options={roleOptions} onChange={(v) => v && setRole(v as UserRole)} />
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: space.md }}>
          {t(
            'Administrators can do everything: manage users and settings, and change, cancel or delete saved records. Accountants add records, issue documents, record payments and finish drafts, but can’t change, cancel or delete anything once it is saved or issued. Issued documents always stay on record. Viewers can only see the books and reports.',
          )}
        </Text>
        {existing && existing.id !== me?.id && <SwitchField label={t('Active')} value={active} onChange={setActive} />}
        {!existing && <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />}
        {!existing && <Text style={{ color: colors.muted, fontSize: 12, marginBottom: space.md }}>{t('This is a temporary password; the user chooses their own at the first sign-in.')}</Text>}
        <Button title={t('Save')} icon="checkmark" onPress={save} />
      </Card>
      {existing && existing.id !== me?.id && (
        <Card>
          <SectionTitle>{t('Reset Password')}</SectionTitle>
          <Text style={{ height: space.sm }} />
          <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
          <Button title={t('Set Temporary Password')} variant="secondary" icon="key-outline" onPress={reset} />
        </Card>
      )}
      {existing && existing.id !== me?.id && <Button title={t('Delete User')} variant="danger" icon="trash-outline" onPress={remove} />}
    </Screen>
  );
}
