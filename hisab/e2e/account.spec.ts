import { expect, test } from '@playwright/test';
import { demoSignIn, DEMO_PASSWORD, expectNoErrors, loadDemo, signIn, watchErrors } from './helpers';

async function deleteMyAccount(page: import('@playwright/test').Page, password: string) {
  await page.goto('/account');
  await page.locator('input[type=password]').last().fill(password);
  await page.getByText('Delete My Account', { exact: true }).last().click(); // section button
  await page.getByText('Delete My Account', { exact: true }).last().click(); // confirm dialog
}

test('a user deletes their own account and can no longer sign in', async ({ page }) => {
  const errors = watchErrors(page);
  await demoSignIn(page, 'owner');
  await deleteMyAccount(page, 'wrong-pass1');
  await expect(page.getByText('The password is incorrect.')).toBeVisible();
  await page.getByText('OK', { exact: true }).last().click();
  await deleteMyAccount(page, DEMO_PASSWORD);
  await expect(page.getByText('Your account has been deleted.')).toBeVisible();
  await page.getByText('OK', { exact: true }).last().click();
  await page.locator('input').nth(0).fill('owner');
  await page.locator('input').nth(1).fill(DEMO_PASSWORD);
  await page.getByText('Sign in', { exact: true }).last().click();
  await expect(page.getByText('Invalid username or password.')).toBeVisible();
  await signIn(page, 'admin'); // the company and other users are untouched
  await expectNoErrors(page, errors);
});

test('the only administrator cannot delete their own account', async ({ page }) => {
  await demoSignIn(page, 'admin');
  await deleteMyAccount(page, DEMO_PASSWORD);
  await expect(page.getByText(/You are the only administrator/)).toBeVisible();
});

test('an administrator deletes another user', async ({ page }) => {
  const errors = watchErrors(page);
  await demoSignIn(page, 'admin');
  await page.goto('/users');
  await page.getByText('Demo Accountant', { exact: false }).click();
  await page.getByText('Delete User', { exact: true }).click();
  await page.getByText('Delete', { exact: true }).last().click();
  await expect(page.getByText('Users & Access').first()).toBeVisible();
  await expect(page.getByText('Demo Accountant', { exact: false })).toHaveCount(0);
  await expectNoErrors(page, errors);
});

test('Delete Company erases the books and the saved sign-in', async ({ page }) => {
  await demoSignIn(page, 'admin');
  await page.goto('/settings');
  await page.getByText('Delete Company', { exact: true }).click();
  await page.getByText('Delete Everything', { exact: true }).click();
  await page.getByText('Yes, erase', { exact: true }).click();
  await expect(page.getByText('Set up your company')).toBeVisible();
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'hisab:pref:lang'));
  expect(keys).toEqual([]);
});

for (const lang of ['en', 'ar'] as const) {
  const w = lang === 'ar'
    ? { register: 'تسجيل شركتي', back: 'العودة إلى النسخة التجريبية', form: 'إعداد شركتك', signIn: 'دخول تجريبي: admin / demo1234', create: 'إنشاء الشركة' }
    : { register: 'Register my company', back: 'Back to the demo', form: 'Set up your company', signIn: 'Demo login: admin / demo1234', create: 'Create Company' };

  test(`${lang}: from the demo to registering a company and back, as often as you like`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await loadDemo(page, lang);
    const books = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => !k.startsWith('hisab:pref:')).sort()));
    const before = await books();
    for (let i = 0; i < 2; i++) {
      await page.getByText(w.register, { exact: true }).click();
      await expect(page.getByText(w.form, { exact: true })).toBeVisible();
      await expect(page.getByText(/Load Demo Company|تحميل شركة تجريبية/)).toHaveCount(0);
      // In sight without scrolling, on a small phone too.
      await expect(page.getByText(w.back, { exact: true })).toBeInViewport({ ratio: 1 });
      await page.getByText(w.back, { exact: true }).click();
      await expect(page.getByText(w.signIn, { exact: true })).toBeVisible();
    }
    expect(await books()).toBe(before); // nothing of the demo is lost on the way
  });

  test(`${lang}: registering from the demo replaces it with the own company`, async ({ page }) => {
    await loadDemo(page, lang);
    await page.getByText(w.register, { exact: true }).click();
    const inputs = page.locator('input:not([type=checkbox])');
    await inputs.first().fill('Muttrah Stores');
    const passwords = page.locator('input[type=password]');
    await passwords.nth(0).fill('muttrah123');
    await passwords.nth(1).fill('muttrah123');
    // Without the terms nothing happens, and the demo is still there.
    await page.getByText(w.create, { exact: true }).click();
    await page.getByText(lang === 'ar' ? 'حسناً' : 'OK', { exact: true }).click();
    await expect(page.getByText(w.back, { exact: true })).toBeVisible();
    await page.getByTestId('terms-consent').click();
    await page.getByText(w.create, { exact: true }).click();
    await expect(page.getByText('Muttrah Stores').first()).toBeVisible();
    await page.reload();
    await expect(page.getByText('Muttrah Stores').first()).toBeVisible();
    await expect(page.getByText(w.back, { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Hisab Demo Trading');
  });
}

// Found on the simulated iPhone on 1 Jan 2027: Enter right after the last letter, on a slow phone, checked the
// password without its last letters. Here the box holds one letter more than the app has heard of.
test('Enter signs in with what is in the password box, also when the app is a letter behind', async ({ page }) => {
  await loadDemo(page);
  const inputs = page.locator('input');
  await inputs.nth(0).fill('admin');
  await inputs.nth(1).fill('demo123');
  await inputs.nth(1).evaluate((box: HTMLInputElement) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'demo1234');
  });
  await inputs.nth(1).press('Enter');
  await expect(page.getByLabel('My Account')).toBeVisible();
});
