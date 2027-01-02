import * as Crypto from 'expo-crypto';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState as RNAppState } from 'react-native';
import { ENV } from '../config/env';
import { canChangeSaved, canCreate, login as checkLogin, restoreSession, SavedSession, saveSession } from '../domain/auth';
import { isDemoCompany } from '../domain/branding';
import { buildReconcileIndex, ReconcileIndex } from '../domain/engine';
import { AccountingError, Account, AnalyticAccount, AppState, AuditEntry, ID, Journal, Partner, PaymentTerm, Product, Tax, User } from '../domain/types';
import { byId, formatAmount, newId } from '../domain/utils';
import { useT } from '../i18n';
import { inOnePiece, minusFirst } from '../i18n/translate';
import { notify } from '../ui/dialog';
import { createSaver } from './persistence';
import { storage } from './storage';

/** Lock the app after this long in the background (unless the user chose to stay signed in). */
const AUTO_LOCK_MS = 5 * 60 * 1000;
/** The remembered sign-in of this variant's books. */
const SESSION_PREF = `session:${ENV.databaseName}`;
/** The last choice of the "Keep me signed in" switch. */
export const KEEP_SIGNED_IN_PREF = 'keepSignedIn';

function readSession(raw: string | null): SavedSession | null {
  try {
    return raw ? (JSON.parse(raw) as SavedSession) : null;
  } catch {
    return null;
  }
}

/** Secure random bytes for password salts. */
export const randomBytes = (n: number) => Crypto.getRandomBytes(n);

interface RunOptions {
  /** Allowed for read-only users too (login bookkeeping, own password). */
  allowReadOnly?: boolean;
  /** Changing, cancelling, reopening or deleting something saved or issued: administrators only (canChangeSaved). */
  requires?: 'admin';
  /** Recorded in the audit log with the signed-in user and time when the change succeeds. */
  audit?: { action: string; ref: string };
}

interface StoreValue {
  ready: boolean;
  state: AppState | null;
  /** Signed-in user (always set below the login gate). */
  user: User | null;
  /** `keep`: stay signed in on this device ("Keep me signed in"). */
  login: (username: string, password: string, keep?: boolean) => string | undefined;
  /** Sign in a user already verified another way (new company, biometrics). */
  startSession: (userId: string, keep?: boolean) => void;
  logout: () => void;
  /**
   * Apply a domain operation. Errors are shown to the user and `false` is returned.
   * The new state is persisted in the background (writes are serialized).
   */
  run: (op: (s: AppState) => AppState, opts?: RunOptions) => boolean;
  /** Like run, but returns a value computed by the operation. */
  runWith: <T>(op: (s: AppState) => { state: AppState; value: T }, opts?: RunOptions) => T | undefined;
  replace: (state: AppState | null) => Promise<void>;
  /** Test versions: what the other set of books on this device holds (the demo and a company can stand side by side). */
  otherBooks: 'demo' | 'company' | null;
  /** Closes these books as they are and opens the other ones, which ask for their own sign-in. `ifEmpty` fills empty ones. */
  switchBooks: (ifEmpty?: () => AppState) => Promise<void>;
}

const kindOf = (s: AppState | null) => (s ? (isDemoCompany(s) ? 'demo' : 'company') : null);

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  const [state, setState] = useState<AppState | null>(null);
  const [ready, setReady] = useState(false);
  const [otherBooks, setOtherBooks] = useState<StoreValue['otherBooks']>(null);
  const ref = useRef<AppState | null>(null);
  const [saver] = useState(() => createSaver(storage));
  const [userId, setUserId] = useState<string | null>(null);
  const userRef = useRef<string | null>(null);
  const backgroundAt = useRef<number | null>(null);
  const kept = useRef(false);
  const user = (userId && state?.users.find((u) => u.id === userId && u.active)) || null;

  const setSession = useCallback((id: string | null, keep = false) => {
    userRef.current = id;
    setUserId(id);
    kept.current = !!id && keep;
    const u = id ? ref.current?.users.find((x) => x.id === id) : undefined;
    storage.setPref(SESSION_PREF, kept.current && u ? JSON.stringify(saveSession(u)) : '').catch(() => undefined);
  }, []);

  // A password change while signed in (own change or forced change) keeps the remembered sign-in.
  const salt = user?.salt;
  useEffect(() => {
    if (kept.current && salt && userRef.current) setSession(userRef.current, true);
  }, [salt, setSession]);

  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (status) => {
      if (status === 'background' || status === 'inactive') {
        backgroundAt.current ??= Date.now();
      } else if (status === 'active') {
        if (!kept.current && backgroundAt.current && Date.now() - backgroundAt.current > AUTO_LOCK_MS) setSession(null);
        backgroundAt.current = null;
      }
    });
    return () => sub.remove();
  }, [setSession]);

  const open = useCallback(async (s: AppState | null) => {
    saver.loaded(s);
    ref.current = s;
    setState(s);
    // Pick up "Keep me signed in" from an earlier visit (and extend it).
    const saved = s ? restoreSession(s, readSession(await storage.getPref(SESSION_PREF).catch(() => null))) : undefined;
    if (saved) setSession(saved.id, true);
  }, [saver, setSession]);

  useEffect(() => {
    storage
      .load()
      .then(open)
      .then(async () => ENV.allowDemoData && setOtherBooks(kindOf(await storage.loadOther().catch(() => null))))
      .catch((e) => notify('Could not open the database', String(e)))
      .finally(() => setReady(true));
  }, [open]);

  const commit = useCallback((next: AppState) => {
    ref.current = next;
    setState(next);
    saver.save(next).catch((e) => notify(t('Saving failed'), String(e)));
  }, [saver, t]);

  const runWith = useCallback(
    <T,>(op: (s: AppState) => { state: AppState; value: T }, opts?: RunOptions): T | undefined => {
      const current = ref.current;
      if (!current) return undefined;
      const role = current.users.find((u) => u.id === userRef.current)?.role;
      if (!opts?.allowReadOnly && current.users.length > 0 && !canCreate(role)) {
        notify(t('Read-only access'), t('Your account can view the books but not change them.'));
        return undefined;
      }
      if (current.users.length > 0 && opts?.requires === 'admin' && !canChangeSaved(role)) {
        notify(t('Administrators only'), t('Only an administrator can change, cancel or delete saved records.'));
        return undefined;
      }
      try {
        const res = op(current);
        if (opts?.audit) {
          const actor = current.users.find((u) => u.id === userRef.current);
          const entry: AuditEntry = { id: newId(), at: new Date().toISOString(), userId: actor?.id, user: actor ? `${actor.name} (${actor.username})` : '—', action: opts.audit.action, ref: opts.audit.ref };
          res.state = { ...res.state, auditLog: [...(res.state.auditLog ?? []), entry] };
        }
        commit(res.state);
        return res.value;
      } catch (e) {
        if (e instanceof AccountingError) notify(t('Validation Error'), t(e.message));
        else notify(t('Unexpected error'), e instanceof Error ? e.message : String(e));
        return undefined;
      }
    },
    [commit, t],
  );

  const run = useCallback(
    (op: (s: AppState) => AppState, opts?: RunOptions) => runWith((s) => ({ state: op(s), value: true }), opts) ?? false,
    [runWith],
  );

  const login = useCallback(
    (username: string, password: string, keep = false): string | undefined => {
      const current = ref.current;
      if (!current) return 'No company';
      const res = checkLogin(current, username, password);
      commit(res.state);
      if (!res.ok) return res.error;
      setSession(res.user.id, keep);
      storage.setPref('lastUser', res.user.username).catch(() => undefined);
      return undefined;
    },
    [commit, setSession],
  );

  const logout = useCallback(() => setSession(null), [setSession]);

  const replace = useCallback(async (next: AppState | null) => {
    // A different set of books needs its own sign-in.
    if (!next || !next.users.some((u) => u.id === userRef.current)) setSession(null);
    ref.current = next;
    setState(next);
    await saver.replace(next);
  }, [saver, setSession]);

  const switchBooks = useCallback(async (ifEmpty?: () => AppState) => {
    const mine = ref.current;
    setReady(false); // nothing can be tapped or changed meanwhile
    let switched = false;
    try {
      // Everything of these books is saved before the others open; if that fails, they stay open.
      await (mine ? saver.save(mine) : saver.idle());
      setSession(null);
      await storage.switchBooks();
      switched = true;
      await open(await storage.load());
      if (!ref.current && ifEmpty) await replace(ifEmpty());
      setOtherBooks(kindOf(mine));
    } catch (e) {
      if (switched) await storage.switchBooks().then(storage.load).then(open).catch(() => undefined);
      notify(t('Could not open the other company'), String(e));
    } finally {
      setReady(true);
    }
  }, [saver, setSession, open, replace, t]);

  const value = useMemo(
    () => ({ ready, state, user, login, startSession: setSession, logout, run, runWith, replace, otherBooks, switchBooks }),
    [ready, state, user, login, setSession, logout, run, runWith, replace, otherBooks, switchBooks],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

/** What the signed-in user may do. Everything is allowed before the first user exists. */
export function usePermissions() {
  const { state, user } = useStore();
  const open = !state || state.users.length === 0;
  return {
    /** Add records and finish drafts. */
    create: open || canCreate(user?.role),
    /** Change, cancel, reopen or delete what is saved or issued. */
    change: open || canChangeSaved(user?.role),
  };
}

/** The current books. Only use below the onboarding gate. */
export function useBooks(): AppState {
  const { state } = useStore();
  if (!state) throw new Error('No company set up');
  return state;
}

export interface Lookups {
  accounts: Map<ID, Account>;
  journals: Map<ID, Journal>;
  partners: Map<ID, Partner>;
  products: Map<ID, Product>;
  taxes: Map<ID, Tax>;
  terms: Map<ID, PaymentTerm>;
  analytic: Map<ID, AnalyticAccount>;
  reconcileIndex: ReconcileIndex;
}

export function useLookups(): Lookups {
  const s = useBooks();
  const accounts = useMemo(() => byId(s.accounts), [s.accounts]);
  const journals = useMemo(() => byId(s.journals), [s.journals]);
  const partners = useMemo(() => byId(s.partners), [s.partners]);
  const products = useMemo(() => byId(s.products), [s.products]);
  const taxes = useMemo(() => byId(s.taxes), [s.taxes]);
  const terms = useMemo(() => byId(s.paymentTerms), [s.paymentTerms]);
  const analytic = useMemo(() => byId(s.analyticAccounts), [s.analyticAccounts]);
  const reconcileIndex = useMemo(() => buildReconcileIndex(s.reconciles), [s.reconciles]);
  return { accounts, journals, partners, products, taxes, terms, analytic, reconcileIndex };
}

/** Currency formatting bound to company settings. */
export function useMoney() {
  const { settings } = useBooks();
  const { lang } = useT();
  return useMemo(
    () =>
      (v: number, withSymbol = true) =>
        minusFirst(lang, inOnePiece(formatAmount(v, settings.decimals, withSymbol ? settings.currencySymbol : ''))),
    [settings, lang],
  );
}
