import { expect, Page, test } from '@playwright/test';
import { demoSignIn, expectNoErrors, watchErrors, readTheScreen } from './helpers';
import { ar } from '../src/i18n/ar';

/**
 * The owner's rule (29 Dec 2026): administrators do everything; accountants add records and finish drafts,
 * but never change, cancel, reopen or delete what is saved; viewers only read.
 */
const CHANGE = [
  'Edit', 'Correct', 'Credit Note', 'Vendor Credit Note', 'Cancel with Credit Note', 'Cancel Document', 'Cancel Voucher', 'Cancel Payroll', 'Cancel Closing',
  'Recalculate', 'Reverse', 'Reopen Day', 'Undo Reconciliation', 'Undo Clearance', 'Bounced / Returned', 'Unreconcile', 'Delete',
];
const ADD = [
  'Save Settings', 'Export Backup', 'Restore Backup', 'Delete Company',
  'Save', 'Confirm', 'Duplicate', 'Register Payment', 'Receive Money', 'Pay Money', 'Cash Expense', 'Expense', 'Other Income', 'New', 'New Invoice', 'New Bill', 'New Entry', 'New Payroll',
  'Post Payroll', 'Close Day', 'Close Period', 'Validate', 'Import CSV', 'Post due depreciation', 'Post due depreciation (all assets)', 'Mark as Cleared', 'Take Photo', 'Choose Photo',
  'Scan Paper', 'Upload PDF / Photo', 'Add', 'Add a line', 'Remove line',
];
const LISTS = [
  '/', '/cashbook', '/bank', '/cash-closing', '/tax-return', '/payroll', '/assets', '/budgets', '/cheques', '/scan', '/items',
  '/moves?type=out_invoice', '/moves?type=in_invoice', '/moves?type=out_refund', '/moves?type=entry', '/payments?partnerType=customer', '/payments?partnerType=supplier',
  '/settings', '/account', '/config/partners?kind=customer', '/config/employees', '/config/products', '/config/accounts', '/config/taxes', '/config/journals',
];

type Ids = Record<string, string[]>;
/** Every record of the demo books, by the address of its screen. */
async function records(page: Page): Promise<string[]> {
  const s: Ids = await page.evaluate(() => {
    const raw = Object.keys(localStorage).map((k) => localStorage.getItem(k)!).find((v) => v.includes('"statementLines"') && v.includes('"moves"'))!;
    const parsed = JSON.parse(raw);
    const st = parsed.moves ? parsed : parsed.state;
    const ids = (list: { id: string }[]) => list.map((x) => x.id);
    // One of each kind and state is enough.
    const oneOfEach = <T extends { id: string }>(list: T[], key: (x: T) => string) => [...new Map(list.map((x) => [key(x), x])).values()].map((x) => x.id);
    return {
      moves: oneOfEach(st.moves.filter((m: { state: string }) => m.state !== 'draft'), (m: any) => `${m.moveType}${m.state}${m.origin}`),
      payments: oneOfEach(st.payments, (p: any) => `${p.paymentType}${p.state}${p.method}${!!p.clearingMoveId}`),
      bank: oneOfEach(st.statementLines, (l: any) => String(l.reconciled)),
      payroll: oneOfEach(st.payrollRuns, (r: any) => r.state),
      assets: ids(st.assets.filter((a: { state: string }) => a.state !== 'draft')).slice(0, 1),
      budgets: ids(st.budgets).slice(0, 1),
      partners: ids(st.partners).slice(0, 1),
      employees: ids(st.employees).slice(0, 1),
      products: ids(st.products).slice(0, 1),
    };
  });
  for (const [k, v] of Object.entries(s)) expect(v.length, `demo books have ${k}`).toBeGreaterThan(0);
  return [
    ...['moves', 'payments', 'payroll', 'assets', 'budgets'].flatMap((k) => s[k].map((id) => `/${k}/${id}`)),
    ...s.bank.map((id) => `/bank/reconcile?id=${id}`),
    ...['partners', 'employees', 'products'].flatMap((k) => s[k].map((id) => `/config/${k}/${id}`)),
  ];
}

/** The forbidden buttons a screen offers. */
async function offered(page: Page, path: string, words: string[]): Promise<string[]> {
  await page.goto(path);
  // The dashboard has a logo instead of a title; its figures come a moment later.
  await expect(path === '/' ? page.getByText(/^(Receivables|الذمم المدينة)$/) : page.getByRole('heading').first(), path).toBeVisible();
  // Until the buttons stay the same for half a second, the screen is still drawing.
  let last = -1;
  for (let same = 0; same < 3; ) {
    const count = await page.getByRole('button').count();
    same = count === last ? same + 1 : 0;
    last = count;
    await page.waitForTimeout(170);
  }
  const names = await page.getByRole('button').evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').replace(/[\uE000-\uF8FF]|[\uDB80-\uDBFF][\uDC00-\uDFFF]/g, '').trim()));
  return names.filter((n) => words.includes(n)).map((n) => `${path}: ${n}`);
}

for (const lang of ['en', 'ar'] as const) {
  const w = (words: string[]) => (lang === 'ar' ? words.map((x) => (ar as Record<string, string>)[x] ?? x) : words);

  test(`${lang}: the owner is offered nothing that adds or changes, on any screen`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = watchErrors(page);
    await demoSignIn(page, 'owner', lang);
    const found: string[] = [];
    for (const path of [...LISTS, ...(await records(page))]) found.push(...(await offered(page, path, w([...ADD, ...CHANGE]))));
    expect(found).toEqual([]);
    await expectNoErrors(page, errors);
  });

  test(`${lang}: an accountant is offered nothing that changes, cancels or deletes a saved record`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = watchErrors(page);
    await demoSignIn(page, 'accountant', lang);
    const saved = await records(page);
    const found: string[] = [];
    for (const path of [...LISTS, ...saved]) found.push(...(await offered(page, path, w(CHANGE))));
    for (const path of saved.filter((x) => /config|budgets/.test(x))) found.push(...(await offered(page, path, w(['Save']))));
    expect(found).toEqual([]);
    await expectNoErrors(page, errors);
  });
}

test('the same sweep finds the administrator\'s buttons, so an empty result means something', async ({ page }) => {
  test.setTimeout(150_000);
  await demoSignIn(page, 'admin');
  const found: string[] = [];
  for (const path of [...LISTS, ...(await records(page))]) found.push(...(await offered(page, path, [...ADD, ...CHANGE])));
  for (const must of ['Scan Paper', 'Receive Money', 'Pay Money', 'Cash Expense', 'New Invoice', 'New Bill', 'New Entry']) expect(found).toContain(`/: ${must}`);
  const words = new Set(found.map((f) => f.split(': ')[1]));
  for (const must of ['Save', 'Delete', 'Edit', 'Correct', 'Credit Note', 'Cancel with Credit Note', 'Cancel Voucher', 'Cancel Payroll', 'Undo Reconciliation', 'New', 'New Invoice', 'Receive Money', 'Close Day', 'Validate', 'Import CSV'])
    expect([...words], must).toContain(must);
});

test('an accountant still does the daily work: new customer, invoice, payment, closing the cash day; then only an administrator can change them', async ({ page }) => {
  const errors = watchErrors(page);
  await demoSignIn(page, 'accountant');
  await page.goto('/config/partners/new?kind=customer');
  await page.getByLabel('Name', { exact: true }).first().fill('Nizwa Dates');
  await page.getByText('Save', { exact: true }).click();
  await page.goto('/config/partners?kind=customer');
  await page.getByText('Nizwa Dates').click();
  await expect(page.getByText('Only an administrator can change, cancel or delete saved records.')).toBeVisible();
  await expect(page.getByText('Save', { exact: true })).toHaveCount(0);
  // Issues an invoice and records its payment.
  await page.goto('/moves/new?type=out_invoice');
  await page.getByRole('button', { name: /^Customer:/ }).first().click();
  await page.getByText('Nizwa Dates').last().click();
  await page.getByText('Add a line', { exact: true }).first().click();
  await page.getByLabel('Description').last().fill('Dates');
  await page.getByLabel('Unit Price').last().fill('100');
  await page.getByText('Confirm', { exact: true }).first().click();
  await readTheScreen(page);
  await page.getByText('Register Payment', { exact: true }).first().click();
  await page.getByText('Confirm', { exact: true }).last().click();
  await expect(page.getByText(/^RV\/\d{4}\/\d+$/).first()).toBeVisible();
  await page.goto('/cash-closing');
  await page.getByText('Close Day', { exact: true }).click();
  await expect(page.getByText('This day is closed.')).toBeVisible();
  await expect(page.getByText('Reopen Day')).toHaveCount(0);
  await expectNoErrors(page, errors);
});

test('a screen opened by its address is refused as well', async ({ page }) => {
  await demoSignIn(page, 'accountant');
  const invoice = (await records(page)).find((x) => x.startsWith('/moves/'))!;
  const voucher = (await records(page)).find((x) => x.startsWith('/payments/'))!;
  for (const path of [`/moves/reverse?id=${invoice.split('/')[2]}`, `/payments/new?editId=${voucher.split('/')[2]}`]) {
    await page.goto(path);
    await expect(page.getByText('Administrators only'), path).toBeVisible();
  }
});

test('the owner cannot record a payment, even from its address', async ({ page }) => {
  await demoSignIn(page, 'owner');
  for (const path of ['/payments/new?partnerType=customer', '/bank/line', '/config/partners/new?kind=customer', '/moves/new?type=out_invoice']) {
    await page.goto(path);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await expect(page.getByText(/^(Save|Confirm)$/), path).toHaveCount(0);
  }
});
