// 25 phone testers for Hisab, run on this computer (no outside service, no key): each one is a phone size,
// a language and a text size. It creates a company, issues an invoice, records a payment and opens the main
// screens, taking a screenshot of each and recording what it finds (text cut with "…" or past the screen's
// edge, buttons too small or off-screen, error messages). Read every screenshot: the checks only point.
// Large text is imitated by enlarging the text in the web build; the phone apps also shrink amounts to fit
// (adjustsFontSizeToFit), which browsers cannot, so a cut amount at large text may already fit on a phone.
// Usage: npm run test:phones   (builds the production web app, serves it, writes test-results/phones/)
//        node scripts/phone-testers.cjs <base url> <out dir> [persona ids, comma-separated]
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2];
const OUT = process.argv[3];
const PASSWORD = 'Secret123';

// 25 phones: sizes from the smallest iPhone to tablets, foldables and Huawei phones, English and Arabic,
// text from normal to 200%, and some with very large amounts and long names.
const personas = [
  { id: '01-iphone-se-en', device: 'iPhone SE (3rd gen)', lang: 'en', scale: 1 },
  { id: '02-iphone-se-ar-large', device: 'iPhone SE (3rd gen)', lang: 'ar', scale: 1.35 },
  { id: '03-iphone-13mini-en-115', device: 'iPhone 13 Mini', lang: 'en', scale: 1.15 },
  { id: '04-iphone-14-ar', device: 'iPhone 14', lang: 'ar', scale: 1 },
  { id: '05-iphone-15-en-bignum', device: 'iPhone 15', lang: 'en', scale: 1, big: true },
  { id: '06-iphone-16-ar-115-bignum', device: 'iPhone 16', lang: 'ar', scale: 1.15, big: true },
  { id: '07-iphone-16promax-ar-large', device: 'iPhone 16 Pro Max', lang: 'ar', scale: 1.35 },
  { id: '08-iphone-17pro-en-160', device: 'iPhone 17 Pro', lang: 'en', scale: 1.6 },
  { id: '09-iphone-air-ar', device: 'iPhone Air', lang: 'ar', scale: 1, big: true },
  { id: '10-iphone-16e-ar-200', device: 'iPhone 16e', lang: 'ar', scale: 2 },
  { id: '11-iphone-17promax-en-135-bignum', device: 'iPhone 17 Pro Max', lang: 'en', scale: 1.35, big: true },
  { id: '12-ipad-mini-en', device: 'iPad Mini', lang: 'en', scale: 1 },
  { id: '13-ipad-pro-ar', device: 'iPad Pro 11', lang: 'ar', scale: 1 },
  { id: '14-galaxy-s24-ar', device: 'Galaxy S24', lang: 'ar', scale: 1 },
  { id: '15-galaxy-a55-en-115', device: 'Galaxy A55', lang: 'en', scale: 1.15 },
  { id: '16-galaxy-s8-ar-large', device: 'Galaxy S8', lang: 'ar', scale: 1.35 },
  { id: '17-fold7-cover-en', device: 'Galaxy Z Fold 7 Cover', lang: 'en', scale: 1, big: true },
  { id: '18-flip7-ar-115', device: 'Galaxy Z Flip 7', lang: 'ar', scale: 1.15 },
  { id: '19-pixel-9-en-200', device: 'Pixel 9', lang: 'en', scale: 2 },
  { id: '20-pixel-7a-ar-160-bignum', device: 'Pixel 7a', lang: 'ar', scale: 1.6, big: true },
  // Huawei (for AppGallery): Playwright has no Huawei devices, so they are defined below.
  { id: '21-huawei-mate60pro-ar', device: 'HUAWEI Mate 60 Pro', lang: 'ar', scale: 1 },
  { id: '22-huawei-p60pro-en-135-bignum', device: 'HUAWEI P60 Pro', lang: 'en', scale: 1.35, big: true },
  { id: '23-huawei-nova12s-ar-115', device: 'HUAWEI nova 12s', lang: 'ar', scale: 1.15 },
  { id: '24-huawei-y7a-en-200', device: 'HUAWEI Y7a', lang: 'en', scale: 2 },
  { id: '25-huawei-p30-ar-135', device: 'HUAWEI P30', lang: 'ar', scale: 1.35 },
];

// Huawei phones. Viewport = the maker's screen resolution ÷ the screen's pixel density (approximate: Huawei
// does not publish the density Chrome uses). User agent: Android with Huawei Browser.
const huaweiUA = (model) =>
  `Mozilla/5.0 (Linux; Android 12; HUAWEI ${model}; HMSCore 6.13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.5735.196 HuaweiBrowser/14.0.6 Mobile Safari/537.36`;
const huawei = (model, width, height) => ({ userAgent: huaweiUA(model), viewport: { width, height }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, defaultBrowserType: 'chromium' });
devices['HUAWEI Mate 60 Pro'] = huawei('Mate 60 Pro', 420, 907); // 1260 x 2720 px ÷ 3
devices['HUAWEI P60 Pro'] = huawei('P60 Pro', 407, 900); // 1220 x 2700 px ÷ 3
devices['HUAWEI nova 12s'] = huawei('nova 12s', 361, 804); // 1084 x 2412 px ÷ 3
devices['HUAWEI Y7a'] = huawei('Y7a', 360, 800); // 720 x 1600 px ÷ 2, the budget range
devices['HUAWEI P30'] = huawei('P30', 360, 780); // 1080 x 2340 px ÷ 3, an older phone

// Text size: makes every piece of text bigger without changing the boxes, like the phone's text-size setting.
const scaleScript = (scale) => `(() => {
  const S = ${scale};
  if (S === 1) return;
  const apply = () => {
    for (const el of document.querySelectorAll('body *')) {
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') continue;
      const want = el.dataset.fsWant;
      if (want && el.style.fontSize === want) continue;
      el.style.fontSize = '';
      el.style.lineHeight = '';
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight);
      const w = (fs * S).toFixed(2) + 'px';
      el.style.fontSize = w;
      if (!isNaN(lh)) el.style.lineHeight = (lh * S).toFixed(2) + 'px';
      el.dataset.fsWant = w;
    }
  };
  new MutationObserver(() => { clearTimeout(window.__fsT); window.__fsT = setTimeout(apply, 30); })
    .observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style'] });
  document.addEventListener('DOMContentLoaded', apply);
})();`;

// What a tester notices on a screen, measured on the page.
const inspect = () => {
  const vw = window.innerWidth;
  const found = [];
  const root = document.scrollingElement;
  if (root.scrollWidth > vw + 2) found.push({ kind: 'sideways-scroll', detail: `page is ${root.scrollWidth}px wide on a ${vw}px screen` });
  const seen = new Set();
  for (const el of document.querySelectorAll('body *')) {
    const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();
    if (!text) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
    // Text that runs past the side of the screen.
    const inScroller = (() => { for (let a = el.parentElement; a; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll') return a.scrollWidth > a.clientWidth + 2; } return false; })();
    if (!inScroller && (r.right > vw + 2 || r.left < -2)) {
      const k = 'off:' + text.slice(0, 40);
      if (!seen.has(k)) { seen.add(k); found.push({ kind: 'text-off-screen', detail: text.slice(0, 80), box: [Math.round(r.left), Math.round(r.right)] }); }
    }
    // Text cut by its box (not a deliberate "…" ellipsis).
    const clipped = (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 3) && (cs.overflow === 'hidden' || cs.overflowX === 'hidden' || cs.overflowY === 'hidden');
    if (clipped && cs.textOverflow !== 'ellipsis' && !cs.webkitLineClamp?.match?.(/\d/)) {
      const k = 'clip:' + text.slice(0, 40);
      if (!seen.has(k)) { seen.add(k); found.push({ kind: 'text-cut', detail: text.slice(0, 80) }); }
    }
    // Shortened with "…": on one line (text-overflow) or after a set number of lines (line clamp).
    const clamp = cs.webkitLineClamp && cs.webkitLineClamp !== 'none';
    if ((cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 2) || (clamp && el.scrollHeight > el.clientHeight + 2)) {
      const k = 'ell:' + text.slice(0, 40);
      if (!seen.has(k)) { seen.add(k); found.push({ kind: 'text-shortened-with-dots', detail: text.slice(0, 80) }); }
    }
  }
  for (const b of document.querySelectorAll('[role=button], button, a[href], [role=link], [role=checkbox], [role=switch], [role=tab]')) {
    const r = b.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const name = (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 50);
    if (r.width < 24 || r.height < 24) found.push({ kind: 'tap-target-small', detail: `${name || '(no name)'}: ${Math.round(r.width)}x${Math.round(r.height)}` });
    if (r.left > vw - 4 || r.right < 4) found.push({ kind: 'button-off-screen', detail: name });
  }
  const err = [...document.querySelectorAll('body *')].find(e => /^(Error|Validation Error|خطأ)/.test((e.textContent || '').trim()) && e.children.length === 0);
  if (err) found.push({ kind: 'error-shown', detail: err.textContent.trim().slice(0, 120) });
  return found;
};

const T = {
  en: { company: 'Company Name', create: 'Create Company', account: 'My Account', customer: 'Customer', search: /Search/, createOpt: 'Create', line: 'Add a line', desc: 'Description', price: 'Unit Price', confirm: 'Confirm', pay: 'Register Payment', bank: 'Bank / Cash', cash: /^Cash/ },
  ar: { company: 'اسم الشركة', create: 'إنشاء الشركة', account: 'حسابي', customer: 'العميل', search: /بحث/, createOpt: 'إنشاء', line: 'إضافة سطر', desc: 'الوصف', price: 'سعر الوحدة', confirm: 'تأكيد', pay: 'تسجيل دفعة', bank: 'البنك / الصندوق', cash: /^النقدية/ },
};

async function runPersona(browser, p) {
  const dir = path.join(OUT, p.id);
  fs.mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ ...devices[p.device], deviceScaleFactor: 1, locale: p.lang === 'ar' ? 'ar-OM' : 'en-GB' });
  await ctx.addInitScript(scaleScript(p.scale));
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('pageerror', e => consoleErrors.push(String(e.message).slice(0, 200)));
  const L = T[p.lang];
  const report = { persona: p, screens: [], steps: [], consoleErrors };
  let n = 0;
  const snap = async (name) => {
    await page.waitForTimeout(900);
    const file = `${String(++n).padStart(2, '0')}-${name}.png`;
    await page.screenshot({ path: path.join(dir, file), fullPage: true });
    const findings = await page.evaluate(inspect);
    report.screens.push({ name, file, url: page.url().replace(BASE, ''), findings });
  };
  const step = async (name, fn) => {
    try { await fn(); report.steps.push({ name, ok: true }); }
    catch (e) {
      report.steps.push({ name, ok: false, error: String(e.message).split('\n')[0].slice(0, 200) });
      await page.screenshot({ path: path.join(dir, `stuck-${name}.png`), fullPage: true }).catch(() => {});
    }
  };

  await step('welcome', async () => {
    await page.goto(BASE + '/');
    if (p.lang === 'ar') await page.getByText('العربية').first().click({ timeout: 15000 });
    await page.getByLabel(L.company).waitFor({ timeout: 20000 });
    await snap('welcome');
  });
  await step('create-company', async () => {
    await page.getByLabel(L.company).fill(p.big ? (p.lang === 'ar' ? 'شركة الخليج الوطنية للتجارة العامة والمقاولات والاستثمار ش.م.م' : 'Gulf National General Trading, Contracting and Investment Company LLC') : (p.lang === 'ar' ? 'شركة الاختبار للتجارة والمقاولات' : 'Al Noor Trading and Contracting LLC'));
    await page.getByTestId('terms-consent').click();
    const inputs = page.locator('input[type=password]');
    await inputs.nth(0).fill(PASSWORD);
    await inputs.nth(1).fill(PASSWORD);
    await snap('welcome-filled');
    await page.getByText(L.create, { exact: true }).click();
    await page.getByLabel(L.account).waitFor({ timeout: 20000 });
    await snap('home');
  });
  await step('invoice', async () => {
    await page.goto(BASE + '/moves/new?type=out_invoice');
    await page.getByRole('button', { name: new RegExp(`^${L.customer}:`) }).first().click();
    await page.getByPlaceholder(L.search).last().fill(p.big ? (p.lang === 'ar' ? 'مؤسسة البركة الحديثة لتجارة مواد البناء والأدوات الصحية' : 'Al Baraka Modern Establishment for Building Materials and Sanitary Ware') : (p.lang === 'ar' ? 'متجر النور للمواد الغذائية' : 'Al Noor Foodstuff Stores'));
    await page.getByText(new RegExp(`^${L.createOpt} "`)).first().click();
    await page.getByText(L.line, { exact: true }).first().click();
    await page.getByLabel(L.desc).last().fill(p.lang === 'ar' ? 'خدمات استشارية شهرية' : 'Monthly consulting services');
    await page.getByLabel(L.price).last().fill(p.big ? '987654.321' : '1250.500');
    await snap('invoice-form');
    await page.getByText(L.confirm, { exact: true }).first().click();
    await page.getByText(/^INV\/\d{4}\/\d{5}$/).first().waitFor({ timeout: 15000 });
    await snap('invoice-confirmed');
  });
  await step('payment', async () => {
    await page.getByText(L.pay, { exact: true }).first().click();
    await page.getByRole('button', { name: new RegExp(`^${L.bank.replace('/', '\\/')}:`) }).first().click();
    await page.getByText(L.cash).last().click();
    await snap('payment-form');
    await page.getByText(L.confirm, { exact: true }).last().click();
    await page.waitForURL(/\/payments\/(?!new)/, { timeout: 15000 });
    await snap('payment-done');
  });
  for (const [name, url] of [
    ['home-with-data', '/'], ['customers', '/customers'], ['invoices', '/moves?type=out_invoice'],
    ['accounting', '/accounting'], ['reports', '/reports'], ['profit-loss', '/reports/profit-loss'],
    ['vat-report', '/reports/vat'], ['vat-return', '/tax-return'], ['cashbook', '/cashbook'],
    ['payroll', '/payroll'], ['employees', '/config/employees'], ['account', '/account'],
    ['settings', '/settings'], ['users', '/users'], ['new-bill', '/moves/new?type=in_invoice'],
  ]) {
    await step(name, async () => { await page.goto(BASE + url); await page.waitForLoadState('networkidle'); await snap(name); });
  }
  await step('sign-in-screen', async () => {
    await page.goto(BASE + '/account');
    await page.getByText(p.lang === 'ar' ? 'تسجيل الخروج' : 'Sign out', { exact: true }).first().click();
    await page.waitForTimeout(1200);
    await snap('sign-in');
  });
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 1));
  await ctx.close();
  return report;
}

(async () => {
  const browser = await chromium.launch();
  const only = process.argv[4] ? process.argv[4].split(',') : null;
  const queue = personas.filter(x => !only || only.includes(x.id));
  const results = [];
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) { const p = queue.shift(); results.push([p, await runPersona(browser, p)]); } }));
  for (const [p, r] of results.sort((a, b) => a[0].id.localeCompare(b[0].id))) {
    const fails = r.steps.filter(s => !s.ok);
    const counts = {};
    for (const s of r.screens) for (const f of s.findings) counts[f.kind] = (counts[f.kind] || 0) + 1;
    console.log(p.id, '| steps failed:', fails.map(f => f.name + ' (' + f.error + ')').join('; ') || 'none', '| findings:', JSON.stringify(counts), '| page errors:', r.consoleErrors.length);
  }
  await browser.close();
})();
