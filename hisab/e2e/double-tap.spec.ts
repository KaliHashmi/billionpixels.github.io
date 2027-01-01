import { expect, Page, test } from '@playwright/test';
import { demoSignIn, expectNoErrors, readTheScreen, watchErrors } from './helpers';

// A quick second tap on "Confirm" (a nervous finger, a slow phone) must not record the same document twice.

const PASSWORD = 'Secret123';

async function createCompany(page: Page) {
  await page.goto('/');
  await page.getByLabel('Company Name').fill('Double Tap LLC');
  await page.getByTestId('terms-consent').click();
  const inputs = page.locator('input[type=password]');
  await inputs.nth(0).fill(PASSWORD);
  await inputs.nth(1).fill(PASSWORD);
  await page.getByText('Create Company', { exact: true }).click();
  await expect(page.getByLabel('My Account')).toBeVisible();
}

async function pick(page: Page, field: string, option: string | RegExp, create = false) {
  await page.getByRole('button', { name: new RegExp(`^${field}:`) }).first().click();
  if (create && typeof option === 'string') {
    await page.getByPlaceholder(/Search/).last().fill(option);
    await page.getByText(new RegExp(`^Create "${option}"`)).click();
  } else {
    await page.getByText(option, { exact: typeof option === 'string' }).last().click();
  }
}

/** What is saved on this device: invoices, credit notes and vouchers. */
async function books(page: Page) {
  await page.waitForTimeout(800); // saving runs just after the screen updates
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => /^hisab:[^:]+\.db$/.test(k))!;
    const s = JSON.parse(localStorage.getItem(key)!);
    const count = (t: string) => s.moves.filter((m: { moveType: string }) => m.moveType === t).length;
    return { invoices: count('out_invoice'), creditNotes: count('out_refund'), payments: s.payments.length };
  });
}

/** Two taps on the same button, as fast as a finger can. The second tap must not raise an error either. */
async function doubleTap(page: Page, button: ReturnType<Page['getByText']>) {
  await button.dblclick();
  await page.waitForTimeout(500);
  await expect(page.getByText(/Validation Error|Error|خطأ/)).toHaveCount(0);
}

test('a double tap on Confirm records one invoice, one payment, one credit note and one receipt', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  await createCompany(page);

  await page.goto('/moves/new?type=out_invoice');
  await pick(page, 'Customer', 'Al Noor Stores', true);
  await page.getByText('Add a line', { exact: true }).first().click();
  await page.getByLabel('Description').last().fill('Consulting');
  await page.getByLabel('Unit Price').last().fill('100');
  await doubleTap(page, page.getByText('Confirm', { exact: true }).first());
  expect(await books(page), 'after confirming the invoice').toMatchObject({ invoices: 1, payments: 0 });
  // "Register Payment" appears where "Confirm" was; the second tap must not open it.
  await expect(page.getByText(/^INV\/\d{4}\/00001$/).first()).toBeVisible();
  await expect(page).not.toHaveURL(/\/payments\/new/);

  await page.goto('/moves?type=out_invoice');
  await page.getByText(/^INV\/\d{4}\/00001$/).first().click();
  await page.getByText('Register Payment', { exact: true }).first().click();
  await pick(page, 'Bank / Cash', /^Cash/);
  await doubleTap(page, page.getByText('Confirm', { exact: true }).last());
  await page.waitForURL(/\/payments\/(?!new)/);
  expect(await books(page), 'after registering the payment').toMatchObject({ invoices: 1, payments: 1 });

  await page.goto('/moves?type=out_invoice');
  await page.getByText(/^INV\/\d{4}\/00001$/).first().click();
  await page.getByText('Credit Note', { exact: true }).first().click();
  await page.getByLabel(/^Reason/).fill('Returned goods');
  await doubleTap(page, page.getByTestId('reverse-submit'));
  await page.waitForURL((u) => !u.pathname.endsWith('/reverse'));
  expect(await books(page), 'after the credit note').toMatchObject({ invoices: 1, payments: 1, creditNotes: 1 });

  // A receipt that is not for an invoice: nothing else would stop a second copy.
  await page.goto('/payments/new?partnerType=customer&direction=inbound');
  await pick(page, 'Customer', 'Al Noor Stores');
  await pick(page, 'Bank / Cash', /^Cash/);
  await page.getByLabel(/^Amount/).fill('50');
  await doubleTap(page, page.getByText('Confirm', { exact: true }).last());
  await page.waitForURL(/\/payments\/(?!new)/);
  expect(await books(page), 'after the advance receipt').toMatchObject({ payments: 2 });
  await expectNoErrors(page, errors);
});

// Found on the live site on 1 Jan 2027: the second tap on Confirm opened the invoice line of the new receipt.
test('the second half of a double tap does not open the line that appears under the finger', async ({ page }) => {
  await demoSignIn(page, 'admin');
  await page.goto('/config/partners?kind=customer');
  await page.getByText('Al Noor Hypermarket').click();
  const button = page.getByRole('button', { name: 'Invoices', exact: true });
  await readTheScreen(page);
  const box = (await button.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];

  // The second tap comes from inside the page, the moment a line is under the finger, and the app's clock stands still
  // between the two: a busy computer must not turn the double tap into two slow ones.
  const secondTap = page.evaluate(
    ([px, py]) =>
      new Promise<void>((done) => {
        const clock = Date.now;
        const stop = () => {
          const now = clock();
          Date.now = () => now;
        };
        document.addEventListener('click', stop, { capture: true, once: true });
        const look = () => {
          const under = document.elementFromPoint(px, py);
          const line = location.pathname.endsWith('/moves') && under?.closest('[tabindex="0"]');
          if (!line || !/INV\//.test(line.textContent ?? '')) return requestAnimationFrame(look);
          under!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: px, clientY: py }));
          Date.now = clock;
          done();
        };
        look();
      }),
    [x, y],
  );
  await page.mouse.click(x, y);
  await secondTap;
  await page.waitForTimeout(600);
  await expect(page).toHaveURL(/\/moves\?/);

  // The same tap a moment later is meant, and opens the line.
  await page.mouse.click(x, y);
  await expect(page).toHaveURL(/\/moves\/(?!new)[^?]+$/);
});
