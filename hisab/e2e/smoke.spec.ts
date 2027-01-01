import { expect, test } from '@playwright/test';
import { demoSignIn, DemoUser, expectNoErrors, watchErrors } from './helpers';

// Every main screen opens without errors, for each role and in both languages.
const SCREENS = [
  '/', '/customers', '/vendors', '/accounting', '/reports', '/account', '/settings',
  '/moves?type=out_invoice', '/moves?type=in_invoice', '/moves?type=entry',
  '/payments?partnerType=customer', '/payments?partnerType=supplier',
  '/scan', '/bank', '/cashbook', '/cheques', '/cash-closing', '/followups', '/assets', '/budgets', '/payroll', '/tax-return', '/items',
];
const REPORTS = [
  'profit-loss', 'balance-sheet', 'cash-flow', 'executive-summary', 'trial-balance', 'general-ledger', 'partner-ledger',
  'journal-audit', 'aged-receivable', 'aged-payable', 'customer-outstanding', 'supplier-outstanding', 'cash-position',
  'pending', 'unallocated', 'cheques', 'bank-reconciliation', 'vat', 'expenses', 'budget', 'payroll', 'analytic',
];
const ADMIN = ['/company', '/users', '/stamp', '/audit'];

for (const lang of ['en', 'ar'] as const) {
  for (const user of ['admin', 'accountant', 'owner'] as DemoUser[]) {
    test(`all screens open: ${user} (${lang})`, async ({ page }) => {
      test.setTimeout(180_000);
      const errors = watchErrors(page);
      await demoSignIn(page, user, lang);
      const paths = [...SCREENS, ...REPORTS.map((r) => `/reports/${r}`), ...(user === 'admin' ? ADMIN : [])];
      for (const path of paths) {
        await page.goto(path);
        // A screen has loaded once its title (or, on the tabs, the account button) is showing.
        await expect(page.getByRole('heading').or(page.getByLabel(lang === 'ar' ? 'حسابي' : 'My Account')).first(), path).toBeVisible();
        await expect(page.getByText(/Unexpected error|خطأ غير متوقع|Unmatched Route|This screen doesn't exist/), path).toHaveCount(0);
      }
      await expectNoErrors(page, errors);
    });
  }
}

for (const lang of ['en', 'ar'] as const) {
  // The owner's screenshot, 1 Jan 2027: the labels (Paid, Overdue…) sat at the other side of the column, each at a different place.
  test(`${lang}: amounts and status labels line up at the edge of the list`, async ({ page }) => {
    await demoSignIn(page, 'admin', lang);
    for (const path of ['/moves?type=out_invoice', '/moves?type=in_invoice', '/cheques', '/payroll', '/assets']) {
      await page.goto(path);
      await expect(page.getByText(/^OMR\s[\d,.]+$/).filter({ visible: true }).first(), path).toBeVisible();
      const edges = await page.evaluate((rtl) => {
        const amounts = [...document.querySelectorAll('div')].filter((e) => e.children.length === 0 && /^OMR\s[\d,.]+$/.test(e.textContent ?? '') && e.offsetParent);
        // The amount, and under it in the same column the amount still due and the label with its frame.
        const column = amounts.map((a) => a.parentElement!).filter((c) => [...c.querySelectorAll('div')].some((e) => getComputedStyle(e).borderRadius === '10px'));
        const parts = column.flatMap((c) => [...c.children].map((x) => (x.children.length === 1 && getComputedStyle(x).borderRadius !== '10px' ? x.children[0] : x)));
        return parts.map((e) => Math.round(rtl ? e.getBoundingClientRect().left : e.getBoundingClientRect().right));
      }, lang === 'ar');
      expect(edges.length, `${path} has labels`).toBeGreaterThan(1);
      expect([...new Set(edges)], path).toHaveLength(1);
      // The titles on the other side too: in Arabic the invoice numbers stood in the middle of the row in a browser.
      const starts = await page.evaluate((rtl) => [...document.querySelectorAll('div')]
        .filter((e) => e.children.length === 0 && /^(INV|BILL)\/[\d/]+$/.test(e.textContent ?? '') && e.offsetParent)
        .map((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return Math.round(rtl ? b.right : b.left); }), lang === 'ar');
      expect(new Set(starts).size, `${path} titles`).toBeLessThanOrEqual(1);
    }
  });
}

for (const lang of ['en', 'ar'] as const) {
  // The owner's screenshot, 1 Jan 2027: these buttons had four different widths and two colours.
  test(`${lang}: the dashboard shortcuts are one even grid`, async ({ page }) => {
    await demoSignIn(page, 'admin', lang);
    const names = lang === 'ar' ? ['فاتورة جديدة', 'فاتورة مشتريات جديدة', 'قبض مبلغ', 'صرف مبلغ', 'مصروف نقدي', 'الإقفال اليومي للصندوق'] : ['New Invoice', 'New Bill', 'Receive Money', 'Pay Money', 'Cash Expense', 'Daily Cash Closing'];
    const boxes = await Promise.all(names.map(async (name) => {
      const button = page.getByRole('button', { name, exact: true }).filter({ visible: true }).first();
      const box = (await button.boundingBox())!;
      return { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height), color: await button.evaluate((e) => getComputedStyle(e).backgroundColor) };
    }));
    expect(new Set(boxes.map((b) => `${b.w}x${b.h} ${b.color}`)).size, JSON.stringify(boxes)).toBe(1);
    expect(new Set(boxes.map((b) => b.x)).size, 'two columns').toBe(2);
    expect(new Set(boxes.map((b) => b.y)).size, 'three rows').toBe(3);
    // The daily jobs are on the first screen, without scrolling.
    await expect(page.getByRole('button', { name: names[0], exact: true }).first()).toBeInViewport();
  });
}

// On an iPhone a text box does not follow the app's Arabic by itself: the search words stood at the far end from their icon (owner's photo, 1 Jan 2027).
test('Arabic: the text in every text box starts at the right', async ({ page }) => {
  await demoSignIn(page, 'admin', 'ar');
  for (const path of ['/moves?type=out_invoice', '/company', '/payments/new?partnerType=customer']) {
    await page.goto(path);
    await expect(page.locator('input').filter({ visible: true }).first(), path).toBeVisible();
    const sides = await page.locator('input:not([type=checkbox]), textarea').filter({ visible: true }).evaluateAll((all) => all.map((e) => getComputedStyle(e).textAlign));
    expect([...new Set(sides)], path).toEqual(['right']);
  }
});

test('Arabic: list rows keep a gap between the title and the amount', async ({ page }) => {
  const errors = watchErrors(page);
  await demoSignIn(page, 'admin', 'ar');
  // A row of the demo company on each list: its title and its amount must not touch (they did in Arabic).
  const rows = [
    ['/moves?type=out_invoice', /^INV\/\d{4}\/\d+$/, 'OMR 294.000'], // the newest invoice; its number starts again each year
    ['/bank', 'CARD SETTLEMENT POS', 'OMR 196.800'],
  ] as const;
  for (const [path, title, amount] of rows) {
    await page.goto(path);
    const t = await page.getByText(title, { exact: true }).filter({ visible: true }).first().boundingBox();
    const a = await page.getByText(amount, { exact: true }).filter({ visible: true }).first().boundingBox();
    expect(t && a, path).toBeTruthy();
    const gap = a!.x + a!.width <= t!.x ? t!.x - (a!.x + a!.width) : a!.x - (t!.x + t!.width);
    expect(gap, `${path}: gap between title and amount`).toBeGreaterThanOrEqual(4);
  }
  await expectNoErrors(page, errors);
});
