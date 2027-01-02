import type { AppState } from '../src/domain/types';
import { Change, createSaver, diffStates } from '../src/data/persistence';
import { storage } from '../src/data/storage';
import { createDemoCompany } from '../src/domain/seed';

// The phone's storage on a real database file. As on the phone, a transaction runs on a connection of its
// own and a write on a locked database fails at once.
jest.mock('expo-sqlite', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { DatabaseSync } = require('node:sqlite');
  const fs = require('node:fs');
  const dir: string = fs.mkdtempSync(`${require('node:os').tmpdir()}/hisab-`);
  const tick = () => new Promise((r) => setTimeout(r, 1));
  const open = (path: string) => {
    const conn = new DatabaseSync(path, { timeout: 0 });
    const later = async <T>(fn: () => T): Promise<T> => {
      await tick();
      return fn();
    };
    return {
      execAsync: (sql: string) => later(() => conn.exec(sql)),
      runAsync: (sql: string, ...args: string[]) => later(() => conn.prepare(sql).run(...args)),
      getFirstAsync: (sql: string, ...args: string[]) => later(() => conn.prepare(sql).get(...args) ?? null),
      getAllAsync: (sql: string) => later(() => conn.prepare(sql).all()),
      async withExclusiveTransactionAsync(task: (txn: unknown) => Promise<void>) {
        const txn = open(path);
        try {
          await txn.execAsync('BEGIN');
          await task(txn);
          await txn.execAsync('COMMIT');
        } catch (e) {
          await txn.execAsync('ROLLBACK').catch(() => undefined);
          throw e;
        } finally {
          txn.close();
        }
      },
      close: () => conn.close(),
    };
  };
  return { openDatabaseAsync: async (name: string) => open(`${dir}/${name}`), removeFile: () => fs.rmSync(dir, { recursive: true, force: true }) };
});
afterAll(() => jest.requireMock('expo-sqlite').removeFile());

/** Long enough for a transaction to have started writing, too short for it to have finished. */
const underway = () => new Promise((r) => setTimeout(r, 30));

describe('saving on the phone', () => {
  const company = createDemoCompany();
  const renamed: AppState = { ...company, partners: company.partners.map((p, i) => (i ? p : { ...p, name: 'Renamed' })) };

  it('keeps a new company saved while the sign-in is being remembered', async () => {
    // As when a company is created: the sign-in is written while the company is still being saved.
    const books = storage.replaceAll(company);
    await underway();
    const results = await Promise.allSettled([books, storage.setPref('session', 'a'), storage.setPref('lastUser', 'admin')]);
    expect(results.filter((r) => r.status === 'rejected')).toEqual([]);
    expect((await storage.load())?.moves).toHaveLength(company.moves.length);
    expect(await storage.getPref('session')).toBe('a');
    expect(await storage.getPref('lastUser')).toBe('admin');
  });

  it('saves a change made at the same moment as a sign-in', async () => {
    const books = storage.apply(diffStates(null, renamed), renamed);
    await underway();
    const results = await Promise.allSettled([books, storage.setPref('session', 'b'), storage.setPref('lastUser', 'sara')]);
    expect(results.filter((r) => r.status === 'rejected')).toEqual([]);
    expect((await storage.load())?.partners.some((p) => p.name === 'Renamed')).toBe(true);
    expect(await storage.getPref('session')).toBe('b');
  });

  it('forgets the company and the sign-in, but not the language, when the company is deleted', async () => {
    await Promise.all([storage.setPref('lang', 'ar'), storage.setPref('session', 'c'), storage.clear()]);
    expect(await storage.load()).toBeNull();
    expect(await storage.getPref('session')).toBeNull();
    expect(await storage.getPref('lang')).toBe('ar');
  });
});

describe('two sets of books on one phone (test version)', () => {
  const mine = { ...createDemoCompany(), settings: { ...createDemoCompany().settings, companyName: 'Muttrah Stores' } };
  const demo = createDemoCompany();

  it('never mixes them: saving, restoring and deleting reach only the open one', async () => {
    await storage.replaceAll(mine);
    await Promise.all([storage.setPref('lang', 'ar'), storage.setPref('lastUser', 'mohd')]);
    const before = await storage.load();

    await storage.switchBooks();
    expect(await storage.load()).toBeNull();
    expect((await storage.loadOther())?.settings.companyName).toBe('Muttrah Stores');
    expect(await storage.getPref('lastUser')).toBeNull();
    expect(await storage.getPref('lang')).toBe('ar'); // one language for the whole app
    await storage.replaceAll(demo);
    await storage.setPref('lastUser', 'admin');
    await storage.clear();
    expect(await storage.load()).toBeNull();
    await storage.replaceAll(demo);

    await storage.switchBooks();
    expect(await storage.load()).toEqual(before);
    expect(await storage.getPref('lastUser')).toBe('mohd');
    expect((await storage.loadOther())?.settings.companyName).toBe(demo.settings.companyName);
    await storage.clear();
    expect((await storage.loadOther())?.moves).toHaveLength(demo.moves.length);
  });

  it('opens the same books after the app was closed', async () => {
    await storage.replaceAll(mine);
    await storage.switchBooks();
    await storage.replaceAll(demo);
    let again!: typeof storage;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      again = require('../src/data/storage').storage;
    });
    expect((await again.load())?.settings.companyName).toBe(demo.settings.companyName);
    expect((await again.loadOther())?.settings.companyName).toBe('Muttrah Stores');
    await storage.switchBooks();
  });
});

describe('a save that fails', () => {
  it('is kept and goes in with the next save', async () => {
    const first = createDemoCompany();
    const second = { ...first, partners: first.partners.map((p, i) => (i ? p : { ...p, name: 'Second' })) };
    const third = { ...second, products: second.products.slice(1) };
    const written: Change[] = [];
    let broken = true;
    const saver = createSaver({
      apply: async (c) => {
        if (broken) throw new Error('disk');
        written.push(c);
      },
      replaceAll: async () => undefined,
      clear: async () => undefined,
    });
    saver.loaded(first);
    await expect(saver.save(second)).rejects.toThrow('disk');
    broken = false;
    await saver.save(third);
    expect(written).toHaveLength(1);
    expect(written[0].upserts.map((u) => u.id)).toEqual([first.partners[0].id]);
    expect(written[0].deletes.map((d) => d.id)).toEqual([first.products[0].id]);
    await saver.save(third);
    expect(written).toHaveLength(1);
  });
});
