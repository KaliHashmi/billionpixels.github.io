import { devices, expect, Page, test } from '@playwright/test';
import { demoSignIn, expectNoErrors, openPostedInvoice, watchErrors } from './helpers';

// Found by the 20-phone test (8 Dec 2026): on a 360-point Android screen, and with amounts in the millions on
// any phone, the dashboard cut amounts to "OMR 1,250.5…", and a long invoice header pushed its status off the
// screen. Amounts must always be shown in full.

test.use({ ...devices['Galaxy S24'], browserName: 'chromium' });

const PASSWORD = 'Secret123';
const LONG_NAME = 'Al Baraka Modern Establishment for Building Materials and Sanitary Ware';

/** Texts on screen that the browser shortened with "…" or that run past the screen's edge. */
const cutTexts = (page: Page) =>
  page.evaluate(() => {
    const vw = window.innerWidth;
    return [...document.querySelectorAll('body *')]
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
      .filter((el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (r.width === 0) return false;
        const clamped = cs.webkitLineClamp && cs.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1;
        const shortened = (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) || clamped;
        if (shortened) return true;
        // A strip that is swiped sideways (the periods, the filters) runs past the edge on purpose.
        for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 1) return false;
        return r.right > vw + 1 || r.left < -1;
      })
      .map((el) => el.textContent!.trim());
  });

for (const lang of ['en', 'ar'] as const) {
  test(`${lang === 'ar' ? 'Arabic: ' : ''}amounts in the millions are shown in full on a small Android phone`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await page.goto('/');
    if (lang === 'ar') await page.getByText('العربية').first().click();
    await page.getByLabel(lang === 'ar' ? 'اسم الشركة' : 'Company Name').fill(lang === 'ar' ? 'شركة الأرقام الكبيرة' : 'Big Numbers LLC');
    await page.getByTestId('terms-consent').click();
    const inputs = page.locator('input[type=password]');
    await inputs.nth(0).fill(PASSWORD);
    await inputs.nth(1).fill(PASSWORD);
    await page.getByText(lang === 'ar' ? 'إنشاء الشركة' : 'Create Company', { exact: true }).click();
    await expect(page.getByLabel(lang === 'ar' ? 'حسابي' : 'My Account')).toBeVisible();

    await page.goto('/moves/new?type=out_invoice');
    await page.getByRole('button', { name: lang === 'ar' ? /^العميل:/ : /^Customer:/ }).first().click();
    await page.getByPlaceholder(/Search|بحث/).last().fill(LONG_NAME);
    await page.getByText(/^(Create|إنشاء) "Al Baraka/).click();
    await page.getByText(lang === 'ar' ? 'إضافة سطر' : 'Add a line', { exact: true }).first().click();
    await page.getByLabel(lang === 'ar' ? 'سعر الوحدة' : 'Unit Price').last().fill('987654.321');
    await page.getByText(lang === 'ar' ? 'تأكيد' : 'Confirm', { exact: true }).first().click();
    await expect(page.getByText(/^INV\/\d{4}\/00001$/).first()).toBeVisible();
    // The invoice number and its status both stay on the screen.
    expect((await cutTexts(page)).filter((x) => /INV\/|Not Paid|غير مدفوعة/.test(x))).toEqual([]);

    // A long customer name is shown in full on the invoice itself (the phone testers, 1 Jan 2027).
    await expect(page.getByText(LONG_NAME, { exact: true }).filter({ visible: true }).first()).toBeVisible();
    expect((await cutTexts(page)).filter((x) => x.startsWith('Al Baraka'))).toEqual([]);

    await page.goto('/');
    await expect(page.getByText(/987,654\.321/).first()).toBeVisible();
    expect((await cutTexts(page)).filter((x) => /\d/.test(x)), 'amounts cut on the dashboard').toEqual([]);
    await expectNoErrors(page, errors);
  });
}

// Found in the design review of the store screenshots (26 Dec 2026).
for (const lang of ['en', 'ar'] as const) {
  const ar = lang === 'ar';

  test(`${ar ? 'Arabic: ' : ''}buttons keep a space between the icon and the word`, async ({ page }) => {
    const errors = watchErrors(page);
    await demoSignIn(page, 'admin', lang);
    await openPostedInvoice(page);
    // Every visible button made of an icon and a word (Register Payment, Credit Note, Print and the others).
    const gaps = await page.evaluate(() =>
      [...document.querySelectorAll('[role=button]')]
        .filter((b) => b.children.length === 2 && b.getBoundingClientRect().width > 0)
        .map((b) => {
          const [icon, word] = [...b.children].map((c) => c.getBoundingClientRect());
          const gap = word.left >= icon.right ? word.left - icon.right : icon.left - word.right;
          return { text: b.textContent!.trim(), gap };
        }),
    );
    expect(gaps.length, 'buttons with an icon').toBeGreaterThan(3);
    expect(gaps.filter((g) => g.gap < 4)).toEqual([]);
    await expectNoErrors(page, errors);
  });

  test(`${ar ? 'Arabic: ' : ''}a posted invoice shows its dates in one format`, async ({ page }) => {
    const errors = watchErrors(page);
    await demoSignIn(page, 'admin', lang);
    await openPostedInvoice(page);
    // Dates read like "01 Jan 2027" throughout, never "2026-12-02".
    const invoiceDate = page.getByText(ar ? 'تاريخ الفاتورة' : 'Invoice Date', { exact: true }).filter({ visible: true }).locator('xpath=following-sibling::*[1]');
    await expect(invoiceDate).toHaveText(ar ? /^\u200F\u2067\d{2}\s\S+\s\d{4}\u2069\u200F$/ : /^\d{2}\s[A-Z][a-z]{2}\s\d{4}$/);
    await expect(page.getByPlaceholder('YYYY-MM-DD')).toHaveCount(0);
    await expectNoErrors(page, errors);
  });

  test(`${ar ? 'Arabic: ' : ''}VAT return amounts stay on one line`, async ({ page }) => {
    const errors = watchErrors(page);
    await demoSignIn(page, 'admin', lang);
    await page.goto('/tax-return');
    await expect(page.getByText(ar ? 'إجمالي ضريبة المدخلات' : 'Total input VAT')).toBeVisible();
    const wrapped = await page.evaluate(() =>
      [...document.querySelectorAll('div[dir], div')]
        .filter((el) => el.childElementCount === 0 && /^OMR [\d,]+\.\d{3}$/.test(el.textContent!.trim()))
        .filter((el) => {
          const lh = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.4;
          return el.getBoundingClientRect().height > lh * 1.5;
        })
        .map((el) => el.textContent!.trim()),
    );
    expect(wrapped).toEqual([]);
    await expectNoErrors(page, errors);
  });
}

test('screen readers hear a button\'s words, not its icon', async ({ page }) => {
  await demoSignIn(page, 'admin');
  await expect(page.getByRole('button', { name: 'Receive Money', exact: true })).toBeVisible();
  await page.goto('/moves/new?type=out_invoice');
  await expect(page.getByRole('button', { name: 'Confirm', exact: true })).toBeVisible();
});

test('the payment, reversal and bank transaction screens have proper titles', async ({ page }) => {
  await demoSignIn(page, 'admin');
  await page.getByText('Receive Money', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Receipt Voucher' })).toBeVisible();
  await page.goto('/bank/line');
  await expect(page.getByRole('heading', { name: 'New Bank Transaction' })).toBeVisible();
});

// Found on the iPhone (29 Dec 2026): a line that began with an Arabic date and ended in "OMR" ran left to right, so
// "01 January – 31 December" read backwards.
test('Arabic: a date range reads from its start to its end, and a due date follows its word', async ({ page }) => {
  await demoSignIn(page, 'admin', 'ar');
  /** Where each word sits on its line (centre, in points): Arabic reads from the largest to the smallest. */
  const places = (line: RegExp, words: string[]) =>
    page.getByText(line).first().evaluate((el, ws) => {
      (el as HTMLElement).style.unicodeBidi = 'plaintext'; // like an iPhone: the text itself decides the line's direction
      const letters: [Node, number][] = []; // the line may be split into several pieces of text
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) for (let i = 0; i < walk.currentNode.textContent!.length; i++) letters.push([walk.currentNode, i]);
      let from = 0;
      return ws.map((w) => {
        const at = el.textContent!.indexOf(w, from);
        from = at + w.length;
        const r = document.createRange();
        r.setStart(...letters[at]);
        r.setEnd(letters[from - 1][0], letters[from - 1][1] + 1);
        const b = r.getBoundingClientRect();
        return { x: b.left + b.width / 2, y: Math.round(b.top) };
      });
    }, words);
  await page.goto('/reports/profit-loss');
  const range = await places(/01\sيناير\s\d{4}.*31\sديسمبر\s\d{4}/, ['يناير', 'ديسمبر', 'OMR']);
  expect(new Set(range.map((p) => p.y)).size, 'the range fits on one line').toBe(1);
  expect(range[0].x).toBeGreaterThan(range[1].x);
  expect(range[1].x).toBeGreaterThan(range[2].x);

  await page.setViewportSize({ width: 1000, height: 800 }); // wide enough for one line
  await page.goto('/moves?type=out_invoice');
  const due = await places(/Sohar Tech Solutions.*الاستحقاق \S+\s\S+\s\d{4}/, ['الاستحقاق', '20']);
  expect(due[0].x).toBeGreaterThan(due[1].x);
});

// Found on the iPhone (29 Dec 2026): after an Arabic label the minus sign moved to the right, "5,860.000-".
test('Arabic: the minus sign of an amount after a label stays on its left', async ({ page }) => {
  await demoSignIn(page, 'admin', 'ar');
  await page.goto('/reports/trial-balance');
  const amount = page.getByText(/^\D?-[\d,.]+\D?$/).first();
  await expect(amount).toBeVisible();
  const [minus, digit] = await amount.evaluate((el) => {
    (el.parentElement as HTMLElement).style.unicodeBidi = 'plaintext'; // like an iPhone: the text itself decides the line's direction
    const text = el.firstChild as Text;
    const at = text.data.indexOf('-');
    return [at, at + 1].map((i) => {
      const r = document.createRange();
      r.setStart(text, i);
      r.setEnd(text, i + 1);
      return r.getBoundingClientRect().left;
    });
  });
  expect(minus).toBeLessThan(digit);
});

test('Arabic: a "new" screen names the item first', async ({ page }) => {
  await demoSignIn(page, 'admin', 'ar');
  await page.goto('/config/employees/new');
  await expect(page.getByText('موظف جديد', { exact: true }).first()).toBeVisible();
});

// Found on the iPhone (29 Dec 2026): "27 ديسمبر" ended one line of an invoice row and "2026" began the next.
for (const lang of ['en', 'ar'] as const) {
  test(`${lang}: a date is never split across two lines or cut off`, async ({ page }) => {
    test.setTimeout(120_000);
    await demoSignIn(page, 'admin', lang);
    let dates = 0;
    const split: string[] = [];
    for (const width of [390, 360, 320]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ['/moves?type=out_invoice', '/moves?type=in_invoice', '/payments?partnerType=customer', '/bank', '/cheques', '/reports/pending', '/reports/general-ledger']) {
        await page.goto(path);
        await expect(page.getByText(/\d{2}\s\S+\s\d{4}/).first(), path).toBeVisible();
        const found = await page.evaluate(() => {
          const out: { text: string; lines: number; cut: boolean }[] = [];
          const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          while (walk.nextNode()) {
            const node = walk.currentNode as Text;
            for (const m of node.data.matchAll(/\d{2}\s[^\s\d]+\s\d{4}/g)) {
              const r = document.createRange();
              r.setStart(node, m.index!);
              r.setEnd(node, m.index! + m[0].length);
              const tops = [...r.getClientRects()].filter((b) => b.width > 1).map((b) => Math.round(b.top / 8));
              const box = node.parentElement!;
              if (tops.length) out.push({ text: node.data, lines: new Set(tops).size, cut: box.scrollHeight > box.clientHeight + 4 });
            }
          }
          return out;
        });
        dates += found.length;
        split.push(...found.filter((f) => f.lines > 1 || f.cut).map((f) => `${width} ${path}: ${f.cut ? 'cut off' : 'split'}: ${f.text}`));
      }
    }
    expect(dates, 'dates were looked at').toBeGreaterThan(50);
    expect(split).toEqual([]);
  });

  test(`${lang}: the share column of the Expense Report has a name, not a second "%"`, async ({ page }) => {
    await demoSignIn(page, 'admin', lang);
    await page.goto('/reports/expenses');
    await expect(page.getByText('100%').first()).toBeVisible();
    await expect(page.getByText(/^%\s*(\d|$)/)).toHaveCount(0);
    await expect(page.getByText(lang === 'ar' ? 'من الإجمالي' : 'Of total').first()).toBeVisible();
  });
}

// The owner's request, 1 Jan 2027: every page fits iPhones, iPads, Android and Huawei phones, tablets and foldables.
const SIZES = {
  'small phone': [320, 568], 'closed foldable': [344, 882], 'Android and Huawei phone': [360, 780], 'large iPhone': [440, 956],
  'open foldable': [712, 798], 'tablet': [800, 1280], 'iPad': [820, 1180], 'tablet on its side': [1280, 800], 'phone on its side': [844, 390],
} as const;
for (const lang of ['en', 'ar'] as const) {
  for (const user of ['admin', 'accountant', 'owner'] as const) {
    test(`${lang}: the ${user}'s pages fit every phone, tablet and foldable`, async ({ page }) => {
      test.setTimeout(120_000);
      const errors = watchErrors(page);
      await demoSignIn(page, user, lang);
      const bad: string[] = [];
      for (const path of ['/', '/accounting', '/settings', '/moves?type=out_invoice', 'invoice', '/payments?partnerType=customer', '/reports/profit-loss', '/reports/vat', '/tax-return', '/cash-closing']) {
        await page.setViewportSize({ width: 390, height: 844 });
        if (path === 'invoice') await openPostedInvoice(page);
        else await page.goto(path);
        await expect(page.getByText(/OMR|ر\.ع|JOURNAL|Journal|يومي|\d/).filter({ visible: true }).first()).toBeVisible();
        for (const [name, [width, height]] of Object.entries(SIZES)) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(60);
          for (const text of await cutTexts(page)) bad.push(`${path} on a ${name}: ${text}`);
          // The page stays a readable column in the middle; only the bars at the top and bottom are full width.
          const widest = await page.evaluate(() => Math.max(...[...document.querySelectorAll('[role=button], input')].filter((e) => (e as HTMLElement).offsetParent).map((e) => e.getBoundingClientRect().width)));
          if (widest > 720) bad.push(`${path} on a ${name}: ${widest} wide`);
          // In the bottom bar the word never touches the white shape of the open tab, beside it or below it.
          const gap = await page.evaluate(() => {
            const pill = [...document.querySelectorAll('div')].find((e) => e.getBoundingClientRect().width === 52 && e.getBoundingClientRect().height === 28 && getComputedStyle(e).backgroundColor === 'rgb(255, 255, 255)');
            const label = [...(pill?.closest('a, [role=tab], [role=button]')?.querySelectorAll('div, span') ?? [])].filter((e) => !e.children.length && /^[\p{L} ]+$/u.test(e.textContent ?? '')).pop();
            if (!pill || !label) return 99;
            const a = pill.getBoundingClientRect(), b = label.getBoundingClientRect();
            return Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom);
          });
          if (gap < 1) bad.push(`${path} on a ${name}: the open tab's word touches its shape (${gap})`);
        }
      }
      expect(bad).toEqual([]);
      await expectNoErrors(page, errors);
    });
  }
}
