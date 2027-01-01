import { ar } from './ar';

export type Lang = 'en' | 'ar';

const NUM = /\d+(?:[.,]\d+)?/g;

/**
 * Translate an English UI string. Keys are the English text itself; strings that only differ
 * by numbers ("VAT 5% (Sales)", "Payroll 2026-03") fall back to a template with {n} placeholders.
 */
export function translate(lang: Lang, key: string, params?: Record<string, string | number>): string {
  let out = key;
  if (lang === 'ar' && key) {
    const direct = ar[key];
    if (direct !== undefined) out = direct;
    else {
      const nums = key.match(NUM);
      const tpl = nums ? ar[key.replace(NUM, '{n}')] : undefined;
      if (tpl !== undefined && nums) {
        let i = 0;
        out = tpl.replace(/\{n\}/g, () => nums[i++] ?? '');
      }
    }
  }
  if (params) for (const [k, v] of Object.entries(params)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

export function hasTranslation(key: string): boolean {
  if (ar[key] !== undefined) return true;
  return !!key.match(NUM) && ar[key.replace(NUM, '{n}')] !== undefined;
}

const MONTHS: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
};

/**
 * Invisible marks for Arabic dates. The inner pair keeps the date's parts in order after a Latin name
 * ("Sohar Tech · 27 ديسمبر 2026"). The outer two count as Arabic letters: the phone ignores what is inside the
 * pair, so without them "01 يناير – 31 ديسمبر · OMR" would run left to right and read backwards.
 */
const isolate = (lang: Lang, date: string) => (lang === 'ar' ? `\u200F\u2067${date}\u2069\u200F` : date);

/** The spaces inside a date don't break: "27 Dec" never ends one line with "2026" on the next. */
export function formatDateIn(lang: Lang, s?: string): string {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  if (!y || !m) return s;
  return isolate(lang, [d && String(d).padStart(2, '0'), MONTHS[lang][m - 1], y].filter(Boolean).join('\u00A0'));
}

/** In an Arabic line the phone moves a leading minus to the right of its number ("5,860.000-"). These invisible marks keep it in front. */
export const minusFirst = (lang: Lang, amount: string) => (lang === 'ar' && amount.startsWith('-') ? `\u2066${amount}\u2069` : amount);

/** "OMR" and its number never end up on two lines. */
export const inOnePiece = (amount: string) => amount.replace(' ', '\u00A0');

export function monthName(lang: Lang, index: number): string {
  return MONTHS[lang][index];
}
