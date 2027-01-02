import * as SQLite from 'expo-sqlite';
import { ENV } from '../config/env';
import { AppState } from '../domain/types';
import { Change, COLLECTIONS, diffStates, migrate, SCHEMA_VERSION, Storage } from './persistence';

type Books = 'first' | 'second';
const FILES: Record<Books, string> = { first: ENV.databaseName, second: ENV.databaseName.replace('.db', '-second.db') };
const opened: Partial<Record<Books, Promise<SQLite.SQLiteDatabase>>> = {};
/** Kept in the first file, next to the language. */
const OPEN_BOOKS = 'openBooks';
let current: Books | null = null;

function file(books: Books): Promise<SQLite.SQLiteDatabase> {
  return (opened[books] ??= (async () => {
    const conn = await SQLite.openDatabaseAsync(FILES[books]);
    await conn.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS records (
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        data TEXT NOT NULL,
        PRIMARY KEY (collection, id)
      );
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    `);
    await conn.runAsync('INSERT OR IGNORE INTO meta (key, value) VALUES (?, ?)', 'schemaVersion', String(SCHEMA_VERSION));
    return conn;
  })());
}

/** Which books are open. Only test versions have second ones. */
async function which(): Promise<Books> {
  if (!current) {
    const row = ENV.allowDemoData ? await (await file('first')).getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', OPEN_BOOKS) : null;
    current ??= row?.value === 'second' ? 'second' : 'first';
  }
  return current;
}

const db = async () => file(await which());
/** The language belongs to the app, not to a company. */
const prefFile = (key: string) => (key === 'lang' ? file('first') : db());

let turn: Promise<unknown> = Promise.resolve();

/** One at a time: a transaction has a connection of its own, and SQLite refuses two writers ("database is locked"). */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = turn.then(work);
  turn = mine.catch(() => undefined);
  return mine;
}

async function write(change: Change, wipe = false): Promise<void> {
  const conn = await db();
  await conn.withExclusiveTransactionAsync(async (txn) => {
    if (wipe) {
      await txn.runAsync('DELETE FROM records');
      await txn.runAsync("DELETE FROM meta WHERE key IN ('settings', 'sequences')");
    }
    for (const u of change.upserts) {
      await txn.runAsync('INSERT OR REPLACE INTO records (collection, id, data) VALUES (?, ?, ?)', u.collection, u.id, JSON.stringify(u.data));
    }
    for (const d of change.deletes) {
      await txn.runAsync('DELETE FROM records WHERE collection = ? AND id = ?', d.collection, d.id);
    }
    for (const m of change.meta) {
      await txn.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', m.key, JSON.stringify(m.value));
    }
  });
}

async function read(conn: SQLite.SQLiteDatabase): Promise<AppState | null> {
  const settings = await conn.getFirstAsync<{ value: string }>("SELECT value FROM meta WHERE key = 'settings'");
  if (!settings) return null;
  const sequences = await conn.getFirstAsync<{ value: string }>("SELECT value FROM meta WHERE key = 'sequences'");
  const state: Record<string, unknown> = {
    settings: JSON.parse(settings.value),
    sequences: sequences ? JSON.parse(sequences.value) : {},
  };
  for (const c of COLLECTIONS) state[c] = [];
  const rows = await conn.getAllAsync<{ collection: string; data: string }>('SELECT collection, data FROM records');
  for (const r of rows) (state[r.collection] as unknown[] | undefined)?.push(JSON.parse(r.data));
  return migrate(state as unknown as AppState);
}

export const storage: Storage = {
  load: async () => read(await db()),
  loadOther: async () => read(await file((await which()) === 'first' ? 'second' : 'first')),
  switchBooks: () =>
    inTurn(async () => {
      const next: Books = (await which()) === 'first' ? 'second' : 'first';
      await (await file('first')).runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', OPEN_BOOKS, next);
      current = next;
    }),
  apply: (change) => inTurn(() => write(change)),
  replaceAll: (state: AppState) => inTurn(() => write(diffStates(null, state), true)),
  clear: () =>
    inTurn(async () => {
      await write({ upserts: [], deletes: [], meta: [] }, true);
      // Deleting the company also forgets sign-in details kept on this device (last username, remembered session, biometrics).
      const conn = await db();
      await conn.runAsync("DELETE FROM meta WHERE key LIKE 'pref:%' AND key <> 'pref:lang'");
    }),
  getPref: (key) =>
    inTurn(async () => {
      const conn = await prefFile(key);
      const row = await conn.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', `pref:${key}`);
      return row?.value ?? null;
    }),
  setPref: (key, value) =>
    inTurn(async () => {
      const conn = await prefFile(key);
      await conn.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', `pref:${key}`, value);
    }),
};
