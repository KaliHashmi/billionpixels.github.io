import { ENV } from '../config/env';
import { AppState } from '../domain/types';
import { migrate, Storage } from './persistence';

// The web build is only used for previews and testing; it keeps the whole book in localStorage.
// Test versions have room for a second set of books, under names of their own (see Storage.switchBooks).
const SECOND_OPEN = 'hisab2:open';
let second = false;
try {
  second = ENV.allowDemoData && localStorage.getItem(SECOND_OPEN) === '1';
} catch {
  // Storage unavailable.
}
const booksKey = (other = false) => `${second !== other ? 'hisab2' : 'hisab'}:${ENV.databaseName}`;
const prefPrefix = () => `${second ? 'hisab2' : 'hisab'}:pref:`;
/** The language belongs to the app, not to a company. */
const prefKey = (key: string) => (key === 'lang' ? 'hisab:pref:lang' : prefPrefix() + key);
let latest: AppState | null = null;

function persist() {
  try {
    if (latest) localStorage.setItem(booksKey(), JSON.stringify(latest));
    else localStorage.removeItem(booksKey());
  } catch (e) {
    // A full browser store must be reported: the change would otherwise be lost on reload.
    if (e instanceof DOMException && e.name === 'QuotaExceededError') {
      throw new Error('This browser has no room left to save the books. Remove some receipt photos or use the iPhone or Android app.\nلا توجد مساحة كافية في المتصفح لحفظ الدفاتر. احذف بعض صور الإيصالات أو استخدم تطبيق آيفون أو أندرويد.');
    }
    // Storage unavailable (private mode): keep data in memory only.
  }
}

export const storage: Storage = {
  async load() {
    try {
      const raw = localStorage.getItem(booksKey());
      latest = raw ? migrate(JSON.parse(raw)) : null;
    } catch {
      latest = null;
    }
    return latest;
  },
  async loadOther() {
    try {
      const raw = localStorage.getItem(booksKey(true));
      return raw ? migrate(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  },
  async switchBooks() {
    if (second) localStorage.removeItem(SECOND_OPEN);
    else localStorage.setItem(SECOND_OPEN, '1');
    second = !second;
  },
  async apply(_change, next) {
    latest = next;
    persist();
  },
  async replaceAll(state) {
    latest = state;
    persist();
  },
  async clear() {
    latest = null;
    persist();
    // Also forget sign-in details kept in this browser (last username, remembered session).
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith(prefPrefix()) && k !== prefKey('lang')) localStorage.removeItem(k);
    } catch {
      // Storage unavailable.
    }
  },
  async getPref(key) {
    try {
      return localStorage.getItem(prefKey(key));
    } catch {
      return null;
    }
  },
  async setPref(key, value) {
    try {
      localStorage.setItem(prefKey(key), value);
    } catch {
      // Preferences are optional.
    }
  },
};
