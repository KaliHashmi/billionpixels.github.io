import { expect, test } from '@playwright/test';
import { demoSignIn, expectNoErrors, openPostedInvoice, watchErrors, readTheScreen } from './helpers';

// Issued tax invoices (Oman VAT): administrators correct them (credit note + new invoice) or cancel
// them with a credit note, accountants can only cancel with a credit note, viewers neither. Never deleted.
const cases = [
  { user: 'admin', edit: true, del: true },
  { user: 'accountant', edit: false, del: false },
  { user: 'owner', edit: false, del: false },
] as const;

for (const c of cases) {
  test(`${c.user}: correct ${c.edit ? 'allowed' : 'hidden'}, cancel with credit note ${c.del ? 'allowed' : 'hidden'} on an issued invoice`, async ({ page }) => {
    const errors = watchErrors(page);
    await demoSignIn(page, c.user);
    await openPostedInvoice(page);
    await expect(page.getByText('Correct', { exact: true })).toHaveCount(c.edit ? 1 : 0);
    await expect(page.getByText('Cancel with Credit Note', { exact: true })).toHaveCount(c.del ? 1 : 0);
    // An issued tax invoice is never deleted or edited in place.
    await expect(page.getByText('Delete', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Edit', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Download PDF')).toBeVisible(); // everyone can print
    await expectNoErrors(page, errors);
  });
}

test('administration screens are for administrators only', async ({ page }) => {
  await demoSignIn(page, 'accountant');
  const pages = { '/company': 'Company Settings', '/users': 'Users & Access', '/users/new': 'New User', '/stamp': 'Stamp & Signature', '/audit': 'Audit Log' };
  for (const [path, title] of Object.entries(pages)) {
    await page.goto(path);
    await expect(page.getByText('Administrators only')).toBeVisible();
    // The page's name, not its address ("users/index").
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  }
});

test('the administrator adds the stamp and signature from Settings', async ({ page }) => {
  await demoSignIn(page, 'admin');
  await page.goto('/accounting');
  await expect(page.getByText('Stamp & Signature', { exact: true })).toHaveCount(0);
  await page.getByText('Settings', { exact: true }).filter({ visible: true }).first().click();
  await page.getByText('Stamp & Signature', { exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Stamp & Signature', exact: true })).toBeVisible();
});

// Owner's request, 1 Jan 2027: everyone can open Settings; only administrators change the company's settings there.
for (const user of ['owner', 'accountant'] as const) {
  test(`${user}: opens Settings from the menu, changes the language, and can only read the company's settings`, async ({ page }) => {
    const errors = watchErrors(page);
    await demoSignIn(page, user);
    for (const from of ['/account', '/accounting']) {
      await page.goto(from);
      await page.getByText('Settings', { exact: true }).filter({ visible: true }).first().click();
      await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
      await page.goBack();
    }
    await page.goto('/settings');
    await expect(page.getByText('Only an administrator can change the company settings.')).toBeVisible();
    for (const admin of ['Save Settings', 'Export Backup', 'Restore Backup', 'Delete Company', 'Lock entries', 'Stamp & Signature']) await expect(page.getByText(admin, { exact: true }), admin).toHaveCount(0);
    await expect(page.locator('input, textarea')).toHaveCount(0);
    await page.getByText('العربية', { exact: true }).click();
    await expect(page.getByRole('heading', { name: 'الإعدادات', exact: true })).toBeVisible();
    // The choice stays after the app is opened again, and English comes back the same way.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'الإعدادات', exact: true })).toBeVisible();
    await page.getByText('English', { exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    await expectNoErrors(page, errors);
  });
}

test('administrator cancels an issued invoice with a credit note; both stay on record', async ({ page }) => {
  const errors = watchErrors(page);
  await demoSignIn(page, 'admin');
  await openPostedInvoice(page);
  const name = (await page.getByText(/^INV\/\d{4}\/\d+$/).first().textContent())!;
  await page.getByText('Cancel with Credit Note', { exact: true }).filter({ visible: true }).first().click();
  const submit = page.getByTestId('reverse-submit');
  await expect(page.getByPlaceholder('e.g. Damaged goods')).toBeVisible(); // the credit-note screen has opened
  await readTheScreen(page);
  await submit.click(); // no reason yet
  await expect(page.getByText('Enter the reason for the credit note.')).toBeVisible();
  await page.getByText('OK', { exact: true }).last().click();
  await page.getByPlaceholder('e.g. Damaged goods').fill('Order cancelled by customer');
  await submit.click();
  await expect(page.getByText(/^RINV\/\d{4}\/\d+$/).first()).toBeVisible();
  await page.goto('/moves?type=out_invoice');
  await expect(page.getByText(name, { exact: true })).toHaveCount(1); // the original invoice is kept
  await expectNoErrors(page, errors);
});

test('administrator sees cancellations in the audit log', async ({ page }) => {
  await demoSignIn(page, 'admin');
  await openPostedInvoice(page);
  const name = (await page.getByText(/^INV\/\d{4}\/\d+$/).first().textContent())!;
  await page.getByText('Cancel with Credit Note', { exact: true }).filter({ visible: true }).first().click();
  await page.getByPlaceholder('e.g. Damaged goods').fill('Duplicate invoice');
  await page.getByTestId('reverse-submit').click();
  await expect(page.getByText(/^RINV\/\d{4}\/\d+$/).first()).toBeVisible();
  await page.goto('/audit');
  await expect(page.getByText('Cancelled with credit note')).toBeVisible();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await expect(page.getByText(/Demo Administrator \(admin\)/)).toBeVisible();
});

test('account changes by an administrator are recorded in the audit log', async ({ page }) => {
  const errors = watchErrors(page);
  await demoSignIn(page, 'admin');
  await page.goto('/users');
  await page.getByText(/Demo Accountant \(accountant\)/).click();
  await page.getByLabel('Password', { exact: true }).fill('temp12345');
  await page.getByLabel('Confirm Password').fill('temp12345');
  await page.getByText('Set Temporary Password').click();
  await page.getByText('OK', { exact: true }).last().click();
  await page.goto('/audit');
  await expect(page.getByText('Reset password', { exact: true }).first()).toBeVisible();
  await expectNoErrors(page, errors);
});

test('Arabic: a role change is recorded in the audit log', async ({ page }) => {
  const errors = watchErrors(page);
  await demoSignIn(page, 'admin', 'ar');
  await page.goto('/users');
  await page.getByText(/\(owner\)/).click();
  await page.getByText('حفظ', { exact: true }).click();
  await page.goto('/audit');
  await expect(page.getByText('عدّل مستخدماً', { exact: true }).first()).toBeVisible();
  await expectNoErrors(page, errors);
});

test('viewers are not offered the "+" (New) button on any list; accountants are', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  const lists = ['/moves?type=out_invoice', '/moves?type=in_invoice', '/payments?partnerType=customer', '/config/partners?kind=customer', '/assets', '/budgets', '/bank'];
  for (const [user, offered] of [['owner', false], ['accountant', true]] as const) {
    await page.context().clearCookies();
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await demoSignIn(page, user);
    for (const path of lists) {
      await page.goto(path);
      await expect(page.getByRole('heading').first(), path).toBeVisible();
      await page.waitForTimeout(500); // let the list finish drawing before checking for the button
      await expect(page.getByRole('button', { name: 'New', exact: true }), `${user} ${path}`).toHaveCount(offered ? 1 : 0);
    }
  }
  await expectNoErrors(page, errors);
});
