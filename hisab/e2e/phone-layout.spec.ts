import { devices, expect, Page, test } from '@playwright/test';
import { expectNoErrors, watchErrors } from './helpers';

// Found by the 20-phone test (8 Dec 2026): on a 360-point Android screen, and with amounts in the millions on
// any phone, the dashboard cut amounts to "OMR 1,250.5…", and a long invoice header pushed its status off the
// screen. Amounts must always be shown in full.

test.use({ ...devices['Galaxy S24'], browserName: 'chromium' });

const PASSWORD = 'Secret123';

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
        return shortened || r.right > vw + 1 || r.left < -1;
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
    await page.getByPlaceholder(/Search|بحث/).last().fill('Al Noor');
    await page.getByText(/^(Create|إنشاء) "Al Noor"/).click();
    await page.getByText(lang === 'ar' ? 'إضافة سطر' : 'Add a line', { exact: true }).first().click();
    await page.getByLabel(lang === 'ar' ? 'سعر الوحدة' : 'Unit Price').last().fill('987654.321');
    await page.getByText(lang === 'ar' ? 'تأكيد' : 'Confirm', { exact: true }).first().click();
    await expect(page.getByText(/^INV\/\d{4}\/00001$/).first()).toBeVisible();
    // The invoice number and its status both stay on the screen.
    expect((await cutTexts(page)).filter((x) => /INV\/|Not Paid|غير مدفوعة/.test(x))).toEqual([]);

    await page.goto('/');
    await expect(page.getByText(/987,654\.321/).first()).toBeVisible();
    expect((await cutTexts(page)).filter((x) => /\d/.test(x)), 'amounts cut on the dashboard').toEqual([]);
    await expectNoErrors(page, errors);
  });
}
