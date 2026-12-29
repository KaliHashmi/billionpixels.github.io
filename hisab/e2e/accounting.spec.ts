import { expect, Locator, Page, test } from '@playwright/test';
import { translate } from '../src/i18n/translate';
import { expectNoErrors, watchErrors } from './helpers';

// The less common accounting work, used from start to finish as an administrator would, in English and Arabic.
// Every amount is worked out by hand. Each test starts from an empty company, so they also run on the production build.

// The tests run in Node, but the project's TypeScript settings have no Node types.
declare const Buffer: { from(data: string): Uint8Array };

const PASSWORD = 'Secret123';
type Lang = 'en' | 'ar';
type Books = {
  moves: { name: string; state: string; moveType: string; origin: string; date: string; lines: { accountId: string; debit: number; credit: number }[] }[];
  accounts: { id: string; code: string }[];
};

/** Everything the tests do on the screens, with the words of one language. */
function screens(page: Page, lang: Lang) {
  const T = (key: string, params?: Record<string, string | number>) => translate(lang, key, params);
  const seen = (l: Locator) => l.filter({ visible: true });
  const text = (key: string) => seen(page.getByText(T(key), { exact: true }));
  const field = (key: string) => seen(page.getByLabel(T(key), { exact: true }));
  const tap = (key: string) => text(key).last().click();
  /** The amounts beside a label ("Total  OMR 105.000"), without the invisible marks of Arabic. */
  const amounts = async (label: string | RegExp, up = 1) => {
    let row = seen(page.getByText(typeof label === 'string' ? T(label) : label, { exact: true })).last();
    for (let i = 0; i < up; i++) row = row.locator('..');
    const s = (await row.innerText()).replace(/[\u200F\u2066-\u2069]/g, '').replace(/-OMR\s/g, '-');
    return s.match(/-?[\d,]+\.\d{3}(?!\d)/g) ?? [];
  };
  const expectAmounts = (label: string | RegExp, values: string[], up = 1) => expect.poll(() => amounts(label, up).catch(() => ['not on screen']), { message: String(label) }).toEqual(values);
  const pick = async (key: string, option: string | RegExp, create = false) => {
    await seen(page.getByRole('button', { name: new RegExp(`^${T(key).replace(/[()/]/g, '\\$&')}:`) })).last().click();
    if (create) {
      await seen(page.getByPlaceholder(/Search|بحث/)).last().fill(option as string);
      await page.getByText(T('Create "{name}"', { name: option as string }), { exact: true }).click();
    } else await seen(page.getByText(option, { exact: typeof option === 'string' })).last().click();
  };
  const books = async (): Promise<Books> => {
    await page.waitForTimeout(800); // saving runs just after the screen updates
    return page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /^hisab:[^:]+\.db$/.test(k))!)!));
  };
  /** What an account holds in the saved books: debits less credits. */
  const balance = async (code: string) => {
    const b = await books();
    const id = b.accounts.find((a) => a.code === code)!.id;
    const sum = b.moves.filter((m) => m.state === 'posted').flatMap((m) => m.lines).filter((l) => l.accountId === id).reduce((x, l) => x + l.debit - l.credit, 0);
    return Math.round(sum * 1000) / 1000 + 0;
  };
  /** Debits equal credits in every entry, whatever the test did. */
  const expectBalanced = async () => {
    const b = await books();
    expect(b.moves.length).toBeGreaterThan(0);
    for (const m of b.moves.filter((x) => x.state === 'posted')) {
      expect(m.lines.reduce((x, l) => x + l.debit - l.credit, 0), `${m.name} balances`).toBeCloseTo(0, 6);
    }
  };
  const start = async (company: string) => {
    await page.goto('/');
    if (lang === 'ar') await page.getByText('العربية').first().click();
    await field('Company Name').fill(company);
    await page.getByTestId('terms-consent').click();
    await page.locator('input[type=password]').nth(0).fill(PASSWORD);
    await page.locator('input[type=password]').nth(1).fill(PASSWORD);
    await tap('Create Company');
    await expect(page.getByLabel(T('My Account'))).toBeVisible();
  };
  const addLine = async (label: string, price: number, account?: RegExp) => {
    await text('Add a line').first().click();
    await field('Description').last().fill(label);
    await field('Unit Price').last().fill(String(price));
    if (account) await pick('Account', account);
  };
  const NUMBER = { out_invoice: /^INV\/\d{4}\/\d{5}$/, in_invoice: /^BILL\/\d{4}\/\d{5}$/ };
  /** An invoice or bill with one line and VAT 5%, confirmed. Ends on its screen; returns its number. */
  const issue = async (type: 'out_invoice' | 'in_invoice', partner: string, label: string, price: number, account?: RegExp) => {
    await page.goto(`/moves/new?type=${type}`);
    const partners = (await books() as unknown as { partners: { name: string }[] }).partners;
    await pick(type === 'out_invoice' ? 'Customer' : 'Vendor', partner, !partners.some((p) => p.name === partner));
    await addLine(label, price, account);
    await text('Confirm').first().click();
    const number = seen(page.getByText(NUMBER[type])).first();
    await expect(number).toBeVisible();
    return (await number.textContent())!;
  };
  const open = async (type: 'out_invoice' | 'in_invoice', number: string) => {
    await page.goto(`/moves?type=${type}`);
    await seen(page.getByText(number, { exact: true })).first().click();
    await expect(text('Amount Due').first()).toBeVisible();
  };
  /** "Register Payment" appears where "Confirm" was, and the app ignores a second tap there within a moment. */
  const registerPayment = async () => {
    await page.waitForTimeout(1000);
    await tap('Register Payment');
  };
  const badge = (key: string) => expect(text(key).first(), key).toBeVisible();
  const ok = () => tap('OK');
  return { T, seen, text, field, tap, amounts, expectAmounts, pick, balance, books, expectBalanced, start, addLine, issue, open, registerPayment, badge, ok };
}

/** The first day of the month `offset` months from now. */
function month(offset: number) {
  const d = new Date();
  const m = new Date(d.getFullYear(), d.getMonth() + offset, 1);
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-01`;
}
const now = new Date();
const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

for (const lang of ['en', 'ar'] as const) {
  const [CUSTOMER, VENDOR, COMPANY] = lang === 'ar' ? ['متجر النور', 'مكتب مسقط', 'شركة الاختبار'] : ['Al Noor Stores', 'Muscat Supplies', 'Accounting Test LLC'];

  test(`${lang}: a purchase bill with a discount and two kinds of VAT is paid in two parts`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    const a = screens(page, lang);
    await a.start(COMPANY);
    await page.goto('/moves/new?type=in_invoice');
    await a.pick('Vendor', VENDOR, true);
    // 10 x 12.500 less 10% = 112.500, VAT 5.625; and 50.000 exempt from VAT.
    await a.addLine('Paper', 12.5, /^615000/);
    await a.field('Quantity').last().fill('10');
    await a.field('Disc. %').last().fill('10');
    await a.text('Add a line').first().click();
    await a.field('Description').last().fill('Insurance');
    await a.field('Unit Price').last().fill('50');
    await a.seen(page.getByRole('button', { name: new RegExp(`^${a.T('Taxes')}:`) })).last().click();
    await a.text('VAT 5% (Purchases)').last().click();
    await a.text('Exempt (Purchases)').last().click();
    await a.tap('Done');
    await a.expectAmounts('Untaxed Amount', ['162.500']);
    await a.expectAmounts('Total', ['168.125']);
    await a.text('Confirm').first().click();
    const bill = (await a.seen(page.getByText(/^BILL\/\d{4}\/00001$/)).first().textContent())!;
    await a.expectAmounts('Amount Due', ['168.125']);

    await a.registerPayment();
    await a.field('Amount').fill('100');
    await expect(page.getByText(/(^|[^\d])68\.125/)).toBeVisible(); // "68.125 will remain due"
    await a.tap('Confirm');
    await expect(page.getByText(/^PV\/\d{4}\/\d+$/).first()).toBeVisible();
    await a.open('in_invoice', bill);
    await a.badge('Partially Paid');
    await a.expectAmounts('Amount Due', ['68.125']);
    await a.registerPayment();
    await a.pick('Bank / Cash', new RegExp(`^${a.T('Cash')}`));
    await a.tap('Confirm');
    await expect(page.getByText(/^PV\/\d{4}\/\d+$/).first()).toBeVisible();
    await a.open('in_invoice', bill);
    await a.badge('In Payment'); // the transfer has not been seen on the bank statement yet
    await a.expectAmounts('Amount Due', ['0.000']);

    expect(await a.balance('211000'), 'nothing is owed to vendors').toBe(0);
    expect(await a.balance('615000')).toBe(112.5);
    expect(await a.balance('131000'), 'input VAT').toBe(5.625);
    expect(await a.balance('101501'), 'cash').toBe(-68.125);
    await page.goto('/tax-return');
    await a.expectAmounts(new RegExp(`^${a.T('Purchases taxed at the standard rate')}`), ['112.500', '5.625']);
    await a.expectAmounts(new RegExp(`^${a.T('Exempt purchases')}`), ['50.000', '0.000']);
    await a.expectAmounts('Net VAT refundable', ['5.625']);
    await a.expectBalanced();
    await expectNoErrors(page, errors);
  });

  test(`${lang}: credit notes, part of an invoice, a whole invoice and a purchase bill`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = watchErrors(page);
    const a = screens(page, lang);
    await a.start(COMPANY);
    const part = await a.issue('out_invoice', CUSTOMER, 'Chairs', 200);
    await a.expectAmounts('Amount Due', ['210.000']);
    await a.tap('Credit Note');
    // Oman: a tax credit note must say why.
    await page.getByTestId('reverse-submit').click();
    await expect(page.getByText(a.T('Enter the reason for the credit note.'))).toBeVisible();
    await a.ok();
    await a.tap('Partial (draft)');
    await a.seen(page.getByLabel(new RegExp(`^${a.T('Reason')}`))).last().fill('One chair damaged');
    await page.getByTestId('reverse-submit').click();
    await expect(a.field('Unit Price').last()).toBeVisible();
    await a.field('Unit Price').last().fill('40');
    await a.expectAmounts('Total', ['42.000']);
    await a.text('Confirm').first().click();
    await expect(a.seen(page.getByText(/^RINV\/\d{4}\/00001$/)).first()).toBeVisible();
    // The customer now owes 210 - 42 = 168.
    await a.open('out_invoice', part);
    await a.expectAmounts('Amount Due', ['168.000']);
    await a.badge('Partially Paid');
    // Together, credit notes can't give back more than the invoice.
    await a.tap('Credit Note');
    await a.seen(page.getByLabel(new RegExp(`^${a.T('Reason')}`))).last().fill('All of it');
    await page.getByTestId('reverse-submit').click();
    await expect(page.getByText(a.T('This is more than what is left of the original document after its other credit notes. Make a partial credit note and lower the amounts.'))).toBeVisible();
    await a.ok();
    // The rest is paid: "Paid", not "Reversed".
    await a.open('out_invoice', part);
    await a.registerPayment();
    await a.pick('Bank / Cash', new RegExp(`^${a.T('Cash')}`));
    await a.tap('Confirm');
    await expect(page.getByText(/^RV\/\d{4}\/\d+$/).first()).toBeVisible();
    await a.open('out_invoice', part);
    await a.badge('Paid');

    const whole = await a.issue('out_invoice', CUSTOMER, 'Desk', 100);
    await a.tap('Cancel with Credit Note');
    await a.seen(page.getByLabel(new RegExp(`^${a.T('Reason')}`))).last().fill('Order cancelled');
    await page.getByTestId('reverse-submit').click();
    await expect(a.seen(page.getByText(/^RINV\/\d{4}\/00002$/)).first()).toBeVisible();
    await a.open('out_invoice', whole);
    await a.badge('Reversed');
    await a.expectAmounts('Amount Due', ['0.000']);

    const bill = await a.issue('in_invoice', VENDOR, 'Paper', 60, /^615000/);
    await a.tap('Vendor Credit Note');
    await page.getByTestId('reverse-submit').click();
    await expect(a.seen(page.getByText(/^RBILL\/\d{4}\/00001$/)).first()).toBeVisible();
    await a.open('in_invoice', bill);
    await a.badge('Reversed');

    expect(await a.balance('121000'), 'owed by customers').toBe(0);
    expect(await a.balance('101501'), 'cash').toBe(168);
    expect(await a.balance('211000'), 'owed to vendors').toBe(0);
    expect(await a.balance('400000'), 'sales 200 - 40').toBe(-160);
    expect(await a.balance('251000'), 'VAT on sales 10 - 2').toBe(-8);
    expect(await a.balance('131000'), 'VAT on purchases').toBe(0);
    await page.goto('/tax-return');
    await a.expectAmounts('Net VAT payable', ['8.000']);
    await a.expectBalanced();
    await expectNoErrors(page, errors);
  });

  test(`${lang}: a bank statement is imported and every line matched`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watchErrors(page);
    const a = screens(page, lang);
    await a.start(COMPANY);
    const exact = await a.issue('out_invoice', CUSTOMER, 'Desk', 100); // 105.000
    const partly = await a.issue('out_invoice', CUSTOMER, 'Chairs', 200); // 210.000
    const short = await a.issue('out_invoice', CUSTOMER, 'Lamp', 300); // 315.000
    const bill = await a.issue('in_invoice', VENDOR, 'Paper', 60, /^615000/); // 63.000
    await page.goto('/bank');
    const csv = ['Date,Description,Debit,Credit', `${TODAY},TRF ONE,,105.000`, `${TODAY},TRF TWO,,200.000`, `${TODAY},TRF THREE,,"314.000"`, `${TODAY},PAPER,63.000,`, `${TODAY},CHARGES,2.100,`, 'wrong date,BAD,1.000,'].join('\n');
    const chooser = page.waitForEvent('filechooser');
    await a.tap('Import CSV');
    await (await chooser).setFiles({ name: 'statement.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.getByText(a.T('{count} transaction(s) imported, {skipped} row(s) skipped.', { count: 5, skipped: 1 }))).toBeVisible();
    await a.ok();
    await a.expectAmounts('Balance of transactions', ['553.900']);

    const line = async (label: string) => {
      await page.goto('/bank');
      await a.seen(page.getByText(label, { exact: true })).click();
    };
    const validated = () => expect(a.text('Bank Reconciliation').or(page.getByText(new RegExp(`^${a.T('Bank Reconciliation')}`))).first()).toBeVisible();
    // The whole invoice.
    await line('TRF ONE');
    await a.tap(exact);
    await a.expectAmounts('Remaining to explain', ['0.000']);
    await a.tap('Validate');
    await validated();
    // Less than the invoice: the rest stays due.
    await line('TRF TWO');
    await a.tap(partly);
    await expect(page.getByText(/10\.000/).first()).toBeVisible();
    await a.tap('Validate');
    await validated();
    // 1.000 kept by the customer's bank: the invoice is settled and the difference is a bank fee.
    await line('TRF THREE');
    await a.tap(short);
    await a.tap('Book difference');
    await a.pick('Account', /^614000/);
    await a.tap('Validate');
    await validated();
    await line('PAPER');
    await a.tap(bill);
    await a.tap('Validate');
    await validated();
    // Charges of 2.100 with VAT inside: 2.000 + 0.100.
    await line('CHARGES');
    await a.pick('Account', /^614000/);
    await a.pick('VAT (amount is VAT-inclusive)', a.T('VAT 5% (Purchases)'));
    await a.tap('Validate');
    await validated();
    await page.goto('/bank');
    await expect(a.text('All caught up!')).toBeVisible();
    await a.expectAmounts('Balance in General Ledger', ['553.900']);

    for (const [number, status, due] of [[exact, 'Paid', '0.000'], [partly, 'Partially Paid', '10.000'], [short, 'Paid', '0.000']]) {
      await a.open('out_invoice', number);
      await a.badge(status);
      await a.expectAmounts('Amount Due', [due]);
    }
    expect(await a.balance('614000'), 'bank fees 1 + 2').toBe(3);
    expect(await a.balance('101401'), 'bank').toBe(553.9);
    await page.goto('/reports/bank-reconciliation');
    await a.expectAmounts('Balance as per bank statement', ['553.900']);
    await a.expectAmounts('Balance as per books (bank account)', ['553.900']);
    await a.expectAmounts('Difference', ['0.000']);

    // Undone: the bill is due again, and the line waits to be matched.
    await page.goto('/bank');
    await a.tap('Reconciled');
    await a.seen(page.getByText('PAPER', { exact: true })).click();
    await a.tap('Undo Reconciliation');
    await a.tap('Undo');
    await expect(a.text('Validate')).toBeVisible();
    await a.open('in_invoice', bill);
    await a.expectAmounts('Amount Due', ['63.000']);
    await page.goto('/reports/bank-reconciliation');
    await a.expectAmounts('Balance as per books (bank account)', ['616.900']);
    await a.expectAmounts('Reconciled statement balance', ['616.900']);
    await a.expectAmounts('Difference', ['0.000']);
    await a.expectBalanced();
    await expectNoErrors(page, errors);
  });

  test(`${lang}: cheques, received and issued, clear, bounce and are matched with the bank`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watchErrors(page);
    const a = screens(page, lang);
    await a.start(COMPANY);
    const inv = await a.issue('out_invoice', CUSTOMER, 'Desk', 100);
    const cheque = async (type: 'out_invoice' | 'in_invoice', number: string, chequeNo: string) => {
      await a.open(type, number);
      await a.registerPayment();
      await a.pick('Bank / Cash', new RegExp(`^${a.T('Bank')}`));
      await a.tap('Cheque');
      await a.tap('Confirm'); // without its number
      await expect(page.getByText(/number|رقم/).filter({ visible: true }).first()).toBeVisible();
      await a.ok();
      await a.seen(page.getByLabel(new RegExp(`^${a.T('Cheque Number')}`))).last().fill(chequeNo);
      await a.field('Bank Name').fill('Bank Dhofar');
      await a.tap('Confirm');
      await expect(a.text('Pending Clearance').first()).toBeVisible();
    };
    await cheque('out_invoice', inv, '1001');
    const voucher = page.url();
    expect(await a.balance('101401'), 'not in the bank yet').toBe(0);
    await page.goto('/cheques');
    await a.expectAmounts('Cheques received – pending clearance', ['105.000']);
    await a.expectAmounts('Cheques issued – pending clearance', ['0.000']);

    await page.goto(voucher);
    await a.tap('Mark as Cleared');
    await expect(a.text('Cleared').first()).toBeVisible();
    expect(await a.balance('101401')).toBe(105);
    await a.tap('Undo Clearance');
    await expect(a.text('Pending Clearance').first()).toBeVisible();
    expect(await a.balance('101401')).toBe(0);
    await a.tap('Bounced / Returned');
    await a.tap('Confirm');
    await expect(a.text('Bounced').first()).toBeVisible();
    await a.open('out_invoice', inv);
    await a.expectAmounts('Amount Due', ['105.000']);

    // A second cheque, matched with the line on the bank statement.
    await cheque('out_invoice', inv, '1002');
    await page.goto('/bank');
    await a.seen(page.getByRole('button', { name: a.T('New') })).last().click();
    await a.seen(page.getByLabel(new RegExp(`^${a.T('Label')}`))).last().fill('CHQ 1002');
    await a.seen(page.getByLabel(new RegExp(`^${a.T('Amount')}`))).last().fill('105');
    await a.tap('Save');
    await a.seen(page.getByText('CHQ 1002', { exact: true })).click();
    await a.seen(page.getByText(/#1002/)).last().click();
    await a.tap('Validate');
    await page.goto('/cheques');
    await a.expectAmounts('Cheques received – pending clearance', ['0.000']);
    await a.text('All').last().click();
    await expect(a.text('Cleared').first()).toBeVisible();
    await expect(a.text('Bounced').first()).toBeVisible();

    const bill = await a.issue('in_invoice', VENDOR, 'Paper', 60, /^615000/);
    await cheque('in_invoice', bill, '2001');
    await page.goto('/cheques');
    await a.expectAmounts('Cheques issued – pending clearance', ['63.000']);
    await a.tap('Issued');
    await a.seen(page.getByText(/^#2001/)).click();
    await a.tap('Mark as Cleared');
    await expect(a.text('Cleared').first()).toBeVisible();
    expect(await a.balance('101401'), '105 in, 63 out').toBe(42);
    expect(await a.balance('201100'), 'cheques waiting').toBe(0);
    expect(await a.balance('101405'), 'cheques under collection').toBe(0);
    expect(await a.balance('121000')).toBe(0);
    await a.expectBalanced();
    await expectNoErrors(page, errors);
  });

  test(`${lang}: the cash day is closed short, reopened, and closed with too much`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    const a = screens(page, lang);
    await a.start(COMPANY);
    await a.issue('out_invoice', CUSTOMER, 'Desk', 100);
    await a.registerPayment();
    await a.pick('Bank / Cash', new RegExp(`^${a.T('Cash')}`));
    await a.tap('Confirm');
    await expect(page.getByText(/^RV\/\d{4}\/\d+$/).first()).toBeVisible();
    await page.goto('/cash-closing');
    await a.expectAmounts('Opening cash', ['0.000']);
    await a.expectAmounts('Expected cash in drawer', ['105.000']);
    await a.field('Counted cash').fill('103.5');
    await a.expectAmounts('Cash difference', ['-1.500']);
    await a.field('Notes').fill('Till short');
    await a.tap('Close Day');
    await expect(a.text('This day is closed.')).toBeVisible();
    await a.expectAmounts('Difference', ['-1.500']);
    expect(await a.balance('617000'), 'cash over/short').toBe(1.5);
    expect(await a.balance('101501'), 'cash').toBe(103.5);

    await page.goto('/cash-closing');
    await expect(page.getByText('Till short')).toBeVisible();
    await a.tap('Reopen Day');
    await a.tap('Reopen Day');
    await expect(a.text('Close Day')).toBeVisible();
    await a.expectAmounts('Expected cash in drawer', ['105.000']);
    expect(await a.balance('617000')).toBe(0);
    await a.field('Counted cash').fill('107');
    await a.expectAmounts('Cash difference', ['2.000']);
    await a.tap('Close Day');
    await expect(a.text('This day is closed.')).toBeVisible();
    expect(await a.balance('617000')).toBe(-2);
    expect(await a.balance('101501')).toBe(107);
    await page.goto('/cashbook');
    await expect(page.getByText(/107\.000/).first()).toBeVisible();
    await a.expectBalanced();
    await expectNoErrors(page, errors);
  });

  test(`${lang}: an asset is bought and depreciated month by month`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = watchErrors(page);
    const a = screens(page, lang);
    await a.start(COMPANY);
    await a.issue('in_invoice', VENDOR, 'Van', 3600, /^151000/);
    await page.goto('/assets');
    await a.seen(page.getByRole('button', { name: a.T('New') })).last().click();
    await a.seen(page.getByLabel(new RegExp(`^${a.T('Asset Name')}`))).fill('Van');
    await a.seen(page.getByLabel(new RegExp(`^${a.T('Original Value')}`))).fill('3600');
    await a.seen(page.getByLabel(a.T('Not Depreciable Value (salvage)'))).fill('4000');
    await a.tap('Save');
    await expect(page.getByText(a.T('Salvage value must be between 0 and the original value.'))).toBeVisible();
    await a.ok();
    await a.seen(page.getByLabel(a.T('Not Depreciable Value (salvage)'))).fill('600');
    await a.seen(page.getByLabel(new RegExp(`^${a.T('Duration (months)').replace(/[()]/g, '\\$&')}`))).fill('30');
    await a.field('First Depreciation Month').fill(month(-3));
    await a.tap('Save');
    await a.tap('Confirm');
    await expect(a.text('Running').first()).toBeVisible();
    await a.tap('Post due depreciation');
    // (3600 - 600) / 30 = 100 a month, for the three months that ended (four on the last day of a month).
    const done = 3 + (new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getDate() === 1 ? 1 : 0);
    await expect(page.getByText(/ ✓$/)).toHaveCount(done);
    expect(await a.balance('620000'), 'depreciation expense').toBe(100 * done);
    expect(await a.balance('151100'), 'accumulated depreciation').toBe(-100 * done);
    // Again, from the list: nothing is posted twice.
    await page.goto('/assets');
    await expect(page.getByText(new RegExp(`${done}/30 .*${(3600 - 100 * done).toLocaleString('en-US')}\\.000`))).toBeVisible();
    await a.tap('Post due depreciation (all assets)');
    await a.ok();
    expect(await a.balance('620000')).toBe(100 * done);
    await page.goto('/reports/balance-sheet');
    await a.expectAmounts(new RegExp(`^151000 `), ['3,600.000']);
    await a.expectAmounts(new RegExp(`^151100 `), [`-${100 * done}.000`]);
    await a.expectBalanced();
    await expectNoErrors(page, errors);
  });

  test(`${lang}: a budget is compared with what was really earned and spent`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = watchErrors(page);
    const a = screens(page, lang);
    await a.start(COMPANY);
    await a.issue('out_invoice', CUSTOMER, 'Desk', 120);
    await a.issue('in_invoice', VENDOR, 'Rent', 40, /^612000/);
    await page.goto('/budgets');
    await a.seen(page.getByRole('button', { name: a.T('New') })).last().click();
    await a.tap('Save');
    await expect(page.getByText(a.T('Name is required.'))).toBeVisible();
    await a.ok();
    await a.seen(page.getByLabel(new RegExp(`^${a.T('Budget Name')}`))).fill('Plan');
    for (const [account, monthly] of [[/^400000/, '100'], [/^612000/, '50']] as const) {
      await a.text('Add a line').first().click();
      await a.pick('Account', account);
      await a.field('Amount per month').last().fill(monthly);
    }
    await a.tap('Save');
    await a.seen(page.getByText('Plan', { exact: true })).first().click();
    await a.tap('Budget vs. Actual');
    await a.text('This Month').first().click();
    // Budget, actual, variance.
    await a.expectAmounts(/^400000 /, ['100.000', '120.000', '20.000']);
    await a.expectAmounts(/^612000 /, ['50.000', '40.000', '-10.000']);
    await expect(a.seen(page.getByText(/120%/)).first()).toBeVisible();
    await expect(a.seen(page.getByText(/80%/)).first()).toBeVisible();
    // Changed: the report follows.
    await page.goto('/budgets');
    await a.seen(page.getByText('Plan', { exact: true })).first().click();
    await a.field('Amount per month').first().fill('240');
    await a.tap('Save');
    await page.goto('/reports/budget');
    await a.text('This Month').first().click();
    await a.expectAmounts(/^400000 /, ['240.000', '120.000', '-120.000']);
    await expect(a.seen(page.getByText(/50%/)).first()).toBeVisible();
    await page.goto('/budgets');
    await a.seen(page.getByText('Plan', { exact: true })).first().click();
    await a.tap('Delete');
    await a.tap('Delete');
    await expect(a.text('No budgets')).toBeVisible();
    await a.expectBalanced();
    await expectNoErrors(page, errors);
  });

  test(`${lang}: a VAT closing is cancelled, closed again with a late invoice, and paid`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = watchErrors(page);
    const a = screens(page, lang);
    await a.start(COMPANY);
    await a.issue('out_invoice', CUSTOMER, 'Desk', 100);
    await a.issue('in_invoice', VENDOR, 'Paper', 40, /^615000/);
    const close = async (net: string) => {
      await page.goto('/tax-return');
      await a.expectAmounts('Net VAT payable', [net]);
      await a.tap('Close Period');
      await a.tap('Post Closing Entry');
      await expect(a.text('VAT return closed')).toBeVisible();
      await a.ok();
    };
    await close('3.000'); // 5.000 - 2.000
    expect(await a.balance('252000'), 'VAT payable').toBe(-3);
    // Closing twice is refused.
    await a.tap('Close Period');
    await a.tap('Post Closing Entry');
    await expect(page.getByText(a.T('A tax closing entry already exists for this period.'))).toBeVisible();
    await a.ok();
    await a.tap('Recalculate');
    await a.tap('Recalculate');
    await expect(page.getByText(a.T('The VAT closing was recalculated.'))).toBeVisible();
    await a.ok();
    expect(await a.balance('252000')).toBe(-3);
    await a.tap('Cancel Closing');
    await a.tap('Cancel Closing');
    await expect(a.text('Cancel Closing')).toHaveCount(0);
    expect(await a.balance('252000')).toBe(0);
    expect(await a.balance('251000'), 'VAT on sales is back').toBe(-5);
    // The period is open again: a late invoice is accepted.
    await a.issue('out_invoice', CUSTOMER, 'Lamp', 20);
    await close('4.000');
    expect(await a.balance('252000')).toBe(-4);
    expect(await a.balance('251000')).toBe(0);
    expect(await a.balance('131000')).toBe(0);
    // Paid to the Tax Authority from the bank.
    await page.goto('/payments/new?partnerType=other&direction=outbound');
    await a.pick('Expense Account', /^252000/);
    await a.pick('Bank / Cash', new RegExp(`^${a.T('Bank')}`));
    await a.seen(page.getByLabel(new RegExp(`^${a.T('Amount')}`))).last().fill('4');
    await a.tap('Confirm');
    await expect(page.getByText(/^PV\/\d{4}\/\d+$/).first()).toBeVisible();
    expect(await a.balance('252000')).toBe(0);
    await a.expectBalanced();
    await expectNoErrors(page, errors);
  });
}
