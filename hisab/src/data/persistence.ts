import { ensureCompanyDefaults } from '../domain/template';
import { AppState, CollectionName } from '../domain/types';

export const COLLECTIONS: CollectionName[] = [
  'accounts',
  'journals',
  'taxes',
  'paymentTerms',
  'partners',
  'products',
  'analyticAccounts',
  'moves',
  'reconciles',
  'payments',
  'statementLines',
  'assets',
  'budgets',
  'employees',
  'payrollRuns',
  'cashClosings',
  'users',
  'auditLog',
  'attachments',
];

export const SCHEMA_VERSION = 1;

export interface Change {
  upserts: { collection: CollectionName; id: string; data: unknown }[];
  deletes: { collection: CollectionName; id: string }[];
  meta: { key: 'settings' | 'sequences'; value: unknown }[];
}

/** Compute the record-level changes between two immutable states. */
export function diffStates(prev: AppState | null, next: AppState): Change {
  const change: Change = { upserts: [], deletes: [], meta: [] };
  for (const c of COLLECTIONS) {
    const before = prev?.[c] as { id: string }[] | undefined;
    const after = next[c] as { id: string }[];
    if (before === after) continue;
    const prevById = new Map((before ?? []).map((r) => [r.id, r]));
    for (const r of after) {
      if (prevById.get(r.id) !== r) change.upserts.push({ collection: c, id: r.id, data: r });
      prevById.delete(r.id);
    }
    for (const id of prevById.keys()) change.deletes.push({ collection: c, id });
  }
  if (prev?.settings !== next.settings) change.meta.push({ key: 'settings', value: next.settings });
  if (prev?.sequences !== next.sequences) change.meta.push({ key: 'sequences', value: next.sequences });
  return change;
}

export function isEmptyChange(c: Change): boolean {
  return !c.upserts.length && !c.deletes.length && !c.meta.length;
}

/** Bring older saved data up to the current shape. */
export function migrate(state: AppState): AppState {
  const empty = Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
  return ensureCompanyDefaults({ ...empty, ...state, sequences: state.sequences ?? {} } as AppState);
}

export interface Storage {
  load(): Promise<AppState | null>;
  /**
   * Test versions keep two sets of books on the device, a company and the demo. One is open, and everything else here
   * (saving, clearing, preferences) reaches only that one. Which one is remembered, like the language, for the whole app.
   */
  switchBooks(): Promise<void>;
  /** The books that are not open. */
  loadOther(): Promise<AppState | null>;
  /** Persist `change`; `next` is the full resulting state. */
  apply(change: Change, next: AppState): Promise<void>;
  replaceAll(state: AppState): Promise<void>;
  clear(): Promise<void>;
  /** Device preferences (language…), kept outside the books so they survive a reset. */
  getPref(key: string): Promise<string | null>;
  setPref(key: string, value: string): Promise<void>;
}

/** Saves one state after another. A change that could not be saved is not lost: it goes in with the next save. */
export function createSaver(storage: Pick<Storage, 'apply' | 'replaceAll' | 'clear'>) {
  let saved: AppState | null = null;
  let queue: Promise<void> = Promise.resolve();
  const add = (work: () => Promise<void>, next: AppState | null) => {
    const mine = queue.then(work).then(() => {
      saved = next;
    });
    queue = mine.catch(() => undefined);
    return mine;
  };
  return {
    loaded(state: AppState | null) {
      saved = state;
    },
    save: (next: AppState) =>
      add(async () => {
        const change = diffStates(saved, next);
        if (!isEmptyChange(change)) await storage.apply(change, next);
      }, next),
    replace: (next: AppState | null) => add(() => (next ? storage.replaceAll(next) : storage.clear()), next),
    /** Resolves when everything before it is written (or has failed). */
    idle: () => queue,
  };
}
