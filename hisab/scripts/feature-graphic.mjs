// Google Play feature graphic (1024 × 500, JPEG, no transparency) in English and Arabic.
// Uses the Android dashboard screenshot, so run `node scripts/store-screenshots.mjs --android` first.
//   node scripts/feature-graphic.mjs [outDir]   (default: store-assets/feature-graphic/)
// Fonts (Montserrat, IBM Plex Sans Arabic; SIL Open Font License) come from the FutureX website's packages:
// run `npm install` in ../futurex-site once.
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.argv[2] ?? 'store-assets/feature-graphic';
const FONTS = '../futurex-site/node_modules/@fontsource';
const font = (family, file, weight) =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`${FONTS}/${file}`).toString('base64')}) format('woff2')}`;
const css = [
  font('Montserrat', 'montserrat/files/montserrat-latin-800-normal.woff2', 800),
  font('Montserrat', 'montserrat/files/montserrat-latin-600-normal.woff2', 600),
  font('Plex Arabic', 'ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff2', 700),
  font('Plex Arabic', 'ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-500-normal.woff2', 500),
].join('');
const icon = readFileSync('assets/brand/hisab-icon.svg', 'utf8').replace('font-family="Montserrat, sans-serif"', "font-family=\"'Montserrat', sans-serif\"");
const shot = (lang) => `data:image/png;base64,${readFileSync(`store-assets/screenshots-android/${lang}-1-dashboard.png`).toString('base64')}`;

// Only claims the app backs up: it makes invoices, prepares the Oman VAT figures, runs payroll and works offline.
const TEXT = {
  en: { dir: 'ltr', font: "'Montserrat'", title: 'Hisab', sub: 'Accounting &amp; VAT<br>for businesses in Oman', tags: ['Invoices', 'VAT', 'Payroll', 'English &amp; Arabic'] },
  ar: { dir: 'rtl', font: "'Plex Arabic'", title: 'حساب', sub: 'المحاسبة وضريبة القيمة المضافة للشركات في عُمان', tags: ['الفواتير', 'الضريبة', 'الرواتب', 'عربي وإنجليزي'] },
};

const page = (lang) => {
  const t = TEXT[lang];
  return `<!doctype html><html dir="${t.dir}"><head><style>${css}
  *{box-sizing:border-box;margin:0}
  body{width:1024px;height:500px;overflow:hidden;background:linear-gradient(135deg,#2D74E6,#1A3A9A);font-family:${t.font},sans-serif;color:#fff;position:relative}
  .text{position:absolute;top:0;bottom:0;inset-inline-start:72px;width:520px;display:flex;flex-direction:column;justify-content:center;gap:18px}
  .icon svg{width:96px;height:96px;display:block;filter:drop-shadow(0 6px 16px rgba(0,0,0,.25))}
  h1{font-weight:800;font-size:${lang === 'ar' ? 76 : 72}px;line-height:1}
  p{font-weight:${lang === 'ar' ? 500 : 600};font-size:26px;line-height:1.35;opacity:.95}
  .tags{display:flex;flex-wrap:wrap;gap:10px}
  .tags span{font-weight:${lang === 'ar' ? 500 : 600};font-size:17px;padding:7px 14px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28)}
  .tags span:last-child{background:#34DBE7;color:#0B2A66;border-color:#34DBE7}
  .phone{position:absolute;inset-inline-end:70px;top:46px;width:270px;height:560px;border-radius:38px;background:#0B1220;padding:10px;box-shadow:0 20px 50px rgba(0,0,0,.35);transform:rotate(${lang === 'ar' ? 4 : -4}deg)}
  .phone img{width:100%;border-radius:30px;display:block}
  </style></head><body>
  <div class="text"><div class="icon">${icon}</div><h1>${t.title}</h1><p>${t.sub}</p>
  <div class="tags">${t.tags.map((x) => `<span>${x}</span>`).join('')}</div></div>
  <div class="phone"><img src="${shot(lang)}"></div></body></html>`;
};

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const lang of ['en', 'ar']) {
    const p = await browser.newPage({ viewport: { width: 1024, height: 500 } });
    await p.setContent(page(lang));
    await p.evaluate(() => document.fonts.ready);
    const loaded = await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').length);
    if (loaded < 2) throw new Error(`Fonts did not load for ${lang}`);
    await p.screenshot({ path: `${OUT}/feature-graphic-${lang}.jpg`, type: 'jpeg', quality: 92 });
  }
} finally {
  await browser.close();
}
console.log(`Saved to ${OUT}/`);
