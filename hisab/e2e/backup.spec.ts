import { expect, test } from '@playwright/test';
import { demoSignIn, expectNoErrors, watchErrors } from './helpers';

declare const Buffer: { from(data: string): Uint8Array };

// Blind security test, 30 Nov 2026: a crafted backup can add a hidden administrator. Before replacing the books,
// the restore confirmation names every user the file lets sign in, its administrators, and anyone new.
for (const lang of ['en', 'ar'] as const) {
  test(`${lang === 'ar' ? 'Arabic: ' : ''}restoring a crafted backup names the hidden administrator before anything is replaced`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    const L = lang === 'ar'
      ? { restore: 'استعادة نسخة احتياطية', admins: 'مديرو النظام:', added: 'غير موجودين في دفاترك الحالية:', cancel: 'إلغاء', trust: 'لا تستعِد إلا ملفاً' }
      : { restore: 'Restore Backup', admins: 'Administrators:', added: 'Not in your current books:', cancel: 'Cancel', trust: 'Restore only a file' };
    await demoSignIn(page, 'admin', lang);
    await page.goto('/settings');

    // The attacker's file: this company's real books with one extra administrator added.
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /^hisab:[^:]+\.db$/.test(k))!)!));
    const admin = state.users.find((u: { username: string }) => u.username === 'admin');
    state.users.push({ ...admin, id: 'backdoor', username: 'svc-support', name: 'Support Desk' });
    const crafted = { name: 'hisab-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'hisab', format: 1, state })) };

    const chooser = page.waitForEvent('filechooser');
    await page.getByText(L.restore, { exact: true }).first().click();
    await (await chooser).setFiles(crafted);
    const dialog = page.getByText(L.admins).last();
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Support Desk (svc-support)');
    await expect(page.getByText(L.added).last()).toContainText('Support Desk (svc-support)');
    await expect(page.getByText(L.trust).last()).toBeVisible();

    // Cancelling keeps the books as they were: the hidden administrator never arrives.
    await page.getByText(L.cancel, { exact: true }).last().click();
    const users = await page.evaluate(() => {
      const raw = Object.keys(localStorage).find((k) => /^hisab:[^:]+\.db$/.test(k));
      return raw ? JSON.parse(localStorage.getItem(raw)!).users.map((u: { username: string }) => u.username) : [];
    });
    expect(users).not.toContain('svc-support');
    await expectNoErrors(page, errors);
  });
}
