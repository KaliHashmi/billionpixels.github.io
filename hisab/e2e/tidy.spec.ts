import { expect, Page, test } from '@playwright/test';
import { demoSignIn, expectNoErrors, openPostedInvoice, watchErrors } from './helpers';

/** The order and look the owner approved on 1 Jan 2027, in both languages. */
const WORDS = {
  en: {
    pay: 'Register Payment', due: 'Amount Due', cancel: 'Cancel with Credit Note', grid: ['Download PDF', 'Print', 'Correct', 'Credit Note', 'Duplicate'], addLine: 'Add a line',
    settings: 'Settings', moved: ['Company Settings', 'Stamp & Signature', 'Users & Access', 'Audit Log', 'Chart of Accounts', 'Journals', 'Taxes', 'Payment Terms', 'Analytic Accounts'],
    expenses: 'Expense Report', thisMonth: 'This Month', thisYear: 'This Fiscal Year', invoiceDate: 'Invoice Date', supplyDate: 'Date of Supply (if different)', day: /^04\s+Nov\s+2026$/,
    form: ['Name', 'Phone', 'Email', 'VAT Registration Number (VATIN)', 'Street', 'City', 'Country', 'Internal Notes'], confirm: 'Confirm', wrongSupply: 'The date of supply must use the YYYY-MM-DD format.',
  },
  ar: {
    pay: 'تسجيل دفعة', due: 'المبلغ المستحق', cancel: 'إلغاء بإشعار دائن', grid: ['تنزيل PDF', 'طباعة', 'تصحيح', 'إشعار دائن', 'نسخ'], addLine: 'إضافة سطر',
    settings: 'الإعدادات', moved: ['إعدادات الشركة', 'الختم والتوقيع', 'المستخدمون والصلاحيات', 'سجل التدقيق', 'دليل الحسابات', 'اليوميات', 'الضرائب', 'شروط الدفع', 'الحسابات التحليلية'],
    expenses: 'تقرير المصروفات', thisMonth: 'هذا الشهر', thisYear: 'هذه السنة المالية', invoiceDate: 'تاريخ الفاتورة', supplyDate: 'تاريخ التوريد (إن اختلف)', day: /04\s+نوفمبر\s+2026/,
    form: ['الاسم', 'الهاتف', 'البريد الإلكتروني', 'رقم التسجيل الضريبي (VATIN)', 'الشارع', 'المدينة', 'الدولة', 'ملاحظات داخلية'], confirm: 'تأكيد', wrongSupply: 'يجب أن يكون تاريخ التوريد بصيغة YYYY-MM-DD.',
  },
} as const;

const shown = (page: Page, text: string) => page.getByText(text, { exact: true }).filter({ visible: true });
const box = async (page: Page, name: string) => (await page.getByRole('button', { name, exact: true }).filter({ visible: true }).first().boundingBox())!;

for (const lang of ['en', 'ar'] as const) {
  const w = WORDS[lang];

  test(`${lang}: the invoice page has one main button, an even grid, and the cancel apart`, async ({ page }) => {
    await demoSignIn(page, 'admin', lang);
    await openPostedInvoice(page);
    const main = await box(page, w.pay);
    const grid = await Promise.all(w.grid.map((n) => box(page, n)));
    const cancel = await box(page, w.cancel);
    // The number starts at the reading side, and the amounts need no scrolling.
    const side = await page.getByText(/^INV\/\d{4}\/\d+$/).filter({ visible: true }).evaluateAll((all) => all.map((e) => getComputedStyle(e).textAlign));
    expect(new Set(side).size, String(side)).toBe(1);
    expect(side[0] === 'right').toBe(lang === 'ar');
    await expect(shown(page, w.due).first()).toBeInViewport();
    await expect(page.getByText(/^OMR\s294\.000$/).filter({ visible: true }).first()).toBeInViewport();
    // Nothing to fill in on an issued invoice: no empty boxes.
    await expect(page.locator('input, textarea').filter({ visible: true })).toHaveCount(0);
    expect(main.width).toBeGreaterThan(grid[0].width * 1.8);
    expect(new Set(grid.slice(0, 4).map((b) => `${Math.round(b.width)}x${Math.round(b.height)}`)).size, JSON.stringify(grid)).toBe(1);
    expect(Math.min(...grid.map((b) => b.y))).toBeGreaterThan(main.y + main.height);
    expect(cancel.y).toBeGreaterThan(Math.max(...grid.map((b) => b.y + b.height)) + 8);
  });

  test(`${lang}: invoices are listed by customer, with the number and the dates below`, async ({ page }) => {
    await demoSignIn(page, 'admin', lang);
    await page.goto('/moves?type=out_invoice');
    const name = (await shown(page, 'Al Noor Hypermarket').first().boundingBox())!;
    const number = (await page.getByText(/^INV\/\d{4}\/00004$/).first().boundingBox())!;
    expect(number.y).toBeGreaterThan(name.y);
    expect(number.y - name.y).toBeLessThan(40);
    // Where a row is too narrow for both, the date goes under the number and leaves no dot behind.
    const dangling = await page.evaluate(() => [...document.querySelectorAll('div')].filter((e) => e.children.length === 0 && /·\s*$/.test(e.textContent ?? '')).length);
    expect(dangling).toBe(0);
  });

  test(`${lang}: setup lists, users and the audit log are in Settings, not in the Accounting menu`, async ({ page }) => {
    await demoSignIn(page, 'admin', lang);
    await page.goto('/accounting');
    await expect(shown(page, w.settings)).toHaveCount(1);
    for (const item of w.moved) await expect(shown(page, item), item).toHaveCount(0);
    for (const item of w.moved) {
      await page.goto('/settings');
      await shown(page, item).first().click();
      await expect(page.getByRole('heading', { name: item, exact: true }), item).toBeVisible();
    }
  });

  test(`${lang}: every report is listed once, and opens with its period first`, async ({ page }) => {
    await demoSignIn(page, 'admin', lang);
    await page.goto('/reports');
    await expect(shown(page, w.expenses)).toBeVisible();
    // The bottom bar repeats some words, so only the rows with a menu icon count.
    const titles = await page.locator('div[tabindex="0"]').evaluateAll((all) => all.filter((e) => (e as HTMLElement).offsetParent && e.getAttribute('role') !== 'tab').map((e) => e.children[1]?.textContent ?? '').filter(Boolean));
    expect(titles.length).toBeGreaterThan(20);
    expect(titles.filter((x, i) => titles.indexOf(x) !== i)).toEqual([]);
    await shown(page, w.expenses).click();
    const chosen = shown(page, w.thisMonth).first();
    await expect(chosen).toBeInViewport();
    expect(await chosen.evaluate((e) => getComputedStyle(e).color)).toBe('rgb(255, 255, 255)');
    await page.goto('/reports/trial-balance');
    await expect(shown(page, w.thisYear).first()).toBeInViewport();
  });

  test(`${lang}: date boxes read like every other date, and a wrong date is not saved`, async ({ page }) => {
    await demoSignIn(page, 'admin', lang);
    await page.goto('/moves/new?type=out_invoice');
    const date = page.getByLabel(w.invoiceDate, { exact: true });
    const read = page.getByText(w.day).filter({ visible: true });
    // Typed by hand, as on a phone: the first key replaces what was there.
    await date.click();
    await page.waitForTimeout(100);
    await page.keyboard.type('2026-11-04');
    await expect(date).toHaveValue('2026-11-04');
    await expect(read).toHaveCount(0);
    await date.blur();
    await expect(read).toHaveCount(1);
    expect(await date.evaluate((e) => getComputedStyle(e).color)).toBe('rgba(0, 0, 0, 0)');
    // The demo's draft invoice is complete, so only the wrong date can stop it.
    await page.goto('/moves?type=out_invoice');
    await shown(page, 'Nizwa Heritage Hotel').first().click();
    const supply = page.getByLabel(w.supplyDate, { exact: true });
    await expect(supply).toHaveValue('');
    await supply.fill('4/11');
    await supply.blur();
    await expect(supply).toHaveValue('4/11');
    await page.getByRole('button', { name: w.confirm, exact: true }).click();
    await expect(page.getByText(w.wrongSupply)).toBeVisible();
    await page.getByText(lang === 'en' ? 'OK' : 'حسناً', { exact: true }).last().click();
    await supply.fill('2026-11-04');
    await page.getByRole('button', { name: w.confirm, exact: true }).click();
    await expect(page.getByRole('button', { name: w.pay, exact: true })).toBeVisible();
  });

  test(`${lang}: a new customer asks for the important things first`, async ({ page }) => {
    await demoSignIn(page, 'admin', lang);
    await page.goto('/config/partners/new?kind=customer');
    const ys = await Promise.all(w.form.map(async (label) => (await page.getByLabel(label, { exact: true }).boundingBox())!.y));
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
  });

  test(`${lang}: one button adds a line; amounts stay in one piece; prices show three decimals`, async ({ page }) => {
    await demoSignIn(page, 'admin', lang);
    await page.goto('/moves/new?type=out_invoice');
    await expect(shown(page, w.addLine)).toHaveCount(1);
    await shown(page, w.addLine).click();
    await expect(shown(page, w.addLine)).toHaveCount(1);
    await page.goto('/config/products');
    await expect(page.getByText(/OMR\s2,400\.000/).first()).toBeVisible();
    for (const path of ['/cheques', '/assets', '/moves?type=out_invoice', '/followups', '/config/employees']) {
      await page.goto(path);
      await expect(page.getByText(/OMR/).filter({ visible: true }).first()).toBeVisible();
      // No text has an ordinary space between OMR and its number, where a line could break.
      const loose = await page.evaluate(() => [...document.querySelectorAll('div, span')].filter((e) => e.children.length === 0 && /OMR \d/.test(e.textContent ?? '')).map((e) => e.textContent));
      expect(loose, path).toEqual([]);
    }
  });
}

test('the Arabic audit log has no English actions', async ({ page }) => {
  await demoSignIn(page, 'admin', 'ar');
  await page.goto('/audit');
  await expect(page.getByText('وافق على شروط الاستخدام وسياسة الخصوصية')).toBeVisible();
  await expect(page.getByText(/^\d{4}-\d{2}-\d{2}$/)).toHaveCount(0);
});

// The owner's request, 1 Jan 2027: the owner's and the accountant's accounts must look as tidy as the administrator's.
for (const lang of ['en', 'ar'] as const) {
  for (const user of ['owner', 'accountant'] as const) {
    test(`${lang}: the ${user} reads saved records as plain lines, without grey or empty boxes`, async ({ page }) => {
      const errors = watchErrors(page);
      await demoSignIn(page, user, lang);
      const boxes = page.locator('input:visible, textarea:visible, [role=switch]:visible');
      await page.goto('/config/partners?kind=customer');
      await page.getByText('Al Noor Hypermarket', { exact: true }).click();
      await expect(shown(page, 'ap@alnoor.example')).toBeVisible();
      await expect(boxes).toHaveCount(0);
      await expect(shown(page, lang === 'ar' ? 'الهاتف' : 'Phone')).toHaveCount(0); // the demo customer has no phone
      await openPostedInvoice(page);
      await expect(shown(page, lang === 'ar' ? 'المبلغ المستحق' : 'Amount Due').first()).toBeInViewport();
      await expect(boxes).toHaveCount(0);
      await expectNoErrors(page, errors);
    });
  }
}

test('ar: the dashboard amounts start at the right, under their Arabic names', async ({ page }) => {
  await demoSignIn(page, 'admin', 'ar');
  const amounts = page.getByText(/^OMR\s[\d,]+\.\d{3}$/).filter({ visible: true });
  await expect(amounts.nth(5)).toBeVisible();
  const sides = await amounts.evaluateAll((all) => all.slice(0, 6).map((e) => getComputedStyle(e).textAlign));
  expect(sides).toEqual(Array(6).fill('right'));
});
