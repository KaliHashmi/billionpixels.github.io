import { backupUsers, ROLE_LABELS } from '../domain/auth';
import { AppState } from '../domain/types';

type T = (key: string, params?: Record<string, string | number>) => string;

/**
 * The part of the restore confirmation that says who the file lets sign in. A crafted backup can add a hidden
 * administrator or change a password (blind security test, 30 Nov 2026), so both restore screens show this first.
 */
export function restoreSummary(t: T, backup: AppState, current?: AppState | null): string {
  const users = backupUsers(backup, current);
  // Each name is isolated so a Latin name keeps its place inside an Arabic sentence; lists use the language's comma.
  const label = (u: { name: string; username: string }) => `\u2068${u.name} (${u.username})\u2069`;
  const list = (us: { name: string; username: string }[]) => us.map(label).join(t(', '));
  const lines = [t('This file lets these users sign in:'), ...users.map((u) => `• ${label(u)} · ${t(ROLE_LABELS[u.role])}`)];
  const admins = users.filter((u) => u.role === 'admin');
  if (admins.length) lines.push('', t('Administrators: {names}', { names: list(admins) }));
  const added = users.filter((u) => u.isNew);
  if (added.length) lines.push(t('Not in your current books: {names}', { names: list(added) }));
  const changed = users.filter((u) => u.passwordChanged);
  if (changed.length) lines.push(t('Different password in this file: {names}', { names: list(changed) }));
  lines.push('', t('Restore only a file you made yourself or received from someone you trust.'));
  return lines.join('\n');
}
