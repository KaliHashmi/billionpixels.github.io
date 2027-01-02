import { expect, test } from '@playwright/test';
import { demoSignIn, DEMO_PASSWORD, expectNoErrors, loadDemo, readTheScreen, signIn, watchErrors } from './helpers';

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

// The test version keeps a company and the demo side by side. Going from one to the other never changes, erases or
// unlocks the company (owner's findings on TestFlight builds 4 and 5, 2 Jan 2027).
for (const lang of ['en', 'ar'] as const) {
  const w = lang === 'ar'
    ? {
        register: 'تسجيل شركتي', toDemo: 'العودة إلى النسخة التجريبية', openDemo: 'فتح النسخة التجريبية', toCompany: 'العودة إلى شركتي', form: 'إعداد شركتك',
        demoLogin: 'دخول تجريبي: admin / demo1234', create: 'إنشاء الشركة', signIn: 'تسجيل الدخول', signOut: 'تسجيل الخروج', account: 'حسابي',
        del: 'حذف الشركة', everything: 'حذف الكل', erase: 'نعم، امسح', wrong: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
      }
    : {
        register: 'Register my company', toDemo: 'Back to the demo', openDemo: 'Open the demo', toCompany: 'Back to my company', form: 'Set up your company',
        demoLogin: 'Demo login: admin / demo1234', create: 'Create Company', signIn: 'Sign in', signOut: 'Sign out', account: 'My Account',
        del: 'Delete Company', everything: 'Delete Everything', erase: 'Yes, erase', wrong: 'Invalid username or password.',
      };
  type P = import('@playwright/test').Page;
  const tap = (page: P, text: string) => page.getByText(text, { exact: true }).last().click();
  const see = (page: P, text: string) => expect(page.getByText(text, { exact: true }).last()).toBeVisible();
  const books = (page: P, which: 'hisab' | 'hisab2') => page.evaluate((k) => localStorage.getItem(k), `${which}:hisab-uat.db`);
  const registerCompany = async (page: P) => {
    await see(page, w.form);
    await page.locator('input:not([type=checkbox])').first().fill('Muttrah Stores');
    await page.locator('input[type=password]').nth(0).fill('muttrah123');
    await page.locator('input[type=password]').nth(1).fill('muttrah123');
    await page.getByTestId('terms-consent').click();
    await tap(page, w.create);
    await expect(page.getByLabel(w.account)).toBeVisible();
  };
  const signOut = async (page: P) => {
    await page.getByLabel(w.account).click();
    await tap(page, w.signOut);
    await see(page, 'Muttrah Stores');
  };

  test(`${lang}: from the demo to registering a company and back, as often as you like`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await loadDemo(page, lang);
    const before = await books(page, 'hisab');
    for (let i = 0; i < 2; i++) {
      await tap(page, w.register);
      await see(page, w.form);
      await expect(page.getByText(/Load Demo Company|تحميل شركة تجريبية/)).toHaveCount(0);
      // In sight without scrolling, on a small phone too.
      await expect(page.getByText(w.toDemo, { exact: true })).toBeInViewport({ ratio: 1 });
      if (i) await page.reload(); // closing the app on the way changes nothing
      await tap(page, w.toDemo);
      await see(page, w.demoLogin);
    }
    expect(await books(page, 'hisab')).toBe(before);
  });

  test(`${lang}: a company registered from the demo stands next to it`, async ({ page }) => {
    const errors = watchErrors(page);
    await loadDemo(page, lang);
    const demo = await books(page, 'hisab');
    await tap(page, w.register);
    await registerCompany(page);
    await page.reload();
    await expect(page.getByText('Muttrah Stores').first()).toBeVisible(); // still signed in to the own company
    await signOut(page);
    await expect(page.getByText(w.openDemo, { exact: true })).toBeInViewport({ ratio: 1 });
    await tap(page, w.openDemo);
    await see(page, w.demoLogin);
    expect(await books(page, 'hisab')).toBe(demo);
    await readTheScreen(page); // the next button stands where the last one was
    await tap(page, w.toCompany);
    await see(page, 'Muttrah Stores');
    await expectNoErrors(page, errors);
  });

  test(`${lang}: nothing done in the demo reaches the own company, not even Delete Company`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    if (lang === 'ar') await page.getByText('العربية').first().click();
    await registerCompany(page);
    await signOut(page);
    const mine = await books(page, 'hisab');
    expect(mine).toContain('Muttrah Stores');

    await tap(page, w.openDemo);
    await see(page, w.demoLogin);
    await signIn(page, 'admin', DEMO_PASSWORD, lang);
    await expect(page.getByText('Muttrah Stores')).toHaveCount(0);
    await page.goto('/settings'); // also a fresh start: the demo is still the open one
    await tap(page, w.del);
    await tap(page, w.everything);
    await tap(page, w.erase);
    await see(page, w.form);
    expect(await books(page, 'hisab2')).toBeNull();
    expect(await books(page, 'hisab')).toBe(mine);

    await tap(page, w.toCompany);
    await see(page, 'Muttrah Stores');
    await page.reload();
    await see(page, 'Muttrah Stores');
    expect(await books(page, 'hisab')).toBe(mine);
    // It is locked as before: the demo's password does not open it, its own does.
    await page.locator('input').nth(0).fill('admin');
    await page.locator('input').nth(1).fill(DEMO_PASSWORD);
    await tap(page, w.signIn);
    await see(page, w.wrong);
    await signIn(page, 'admin', 'muttrah123', lang);
    await expectNoErrors(page, errors);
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
