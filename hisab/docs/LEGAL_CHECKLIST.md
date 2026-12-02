# Legal launch checklist: Hisab

The 35-item checklist from `.claude/skills/legal-launch-checklist/SKILL.md`, applied to Hisab. Re-run it before every release.

**Last run:** 18 November 2026, before the first App Store and Google Play submission. All 35 items re-checked against what changed since 8 November: the store listing texts and screenshots (`docs/STORE_LISTING.md`, `store-assets/screenshots-draft/`), iPhone only, the accessibility fixes and the corrected role description. No data, consent, payment, SDK or legal-page change, so the privacy policy, terms and store privacy answers stay as they are. Before that: 16 November (items 29–30) and the full run of 8 November 2026 (receipt photos and CSV import of purchases added; the privacy policy now covers the camera and receipt photos, and `TERMS_VERSION` moved to 2026-11-08 so administrators accept it again). Re-checked the same day for the "accounting documents only" check: no new data, permission, SDK or network call, so the privacy policy and store answers stay as they are.

Hisab keeps all books on the device. It has no server, no accounts held by us, no analytics, no payments and no AI. That is why many items are N/A, and each one becomes relevant again if that changes.

| # | Item | Status | Evidence / what was done |
|---|---|---|---|
| 1 | Privacy policy | Done | `site/privacy.html`, linked before sign-in (`LegalLinks`), on the store listing and in Settings › About. Now names the publisher, the cookies position, the hosts (Cloudflare for these pages on futurexoman.com, GitHub Pages for the web version; updated 2 Dec 2026, TERMS_VERSION 2026-12-02) and "no AI training" |
| 2 | Terms of use | **Fixed** | New `site/terms.html` (bilingual). Covers the publisher, licence, tax responsibility (not OTA-approved, not a Fawtara provider), price and auto-renewal, refunds, no uptime promise, liability, Omani law and Muscat courts |
| 3 | Accept checkbox | **Fixed** | `TermsConsent` on the welcome screen. Create Company, Restore and Load Demo are blocked until it is ticked (`e2e/terms.spec.ts`, English and Arabic) |
| 4 | Record acceptance | **Fixed** | `src/domain/legal.ts` stores the version, time and who accepted, and writes an audit-log entry. Settings › About shows it. A new `TERMS_VERSION` asks the administrator again (`TermsGateScreen`). Tested in `__tests__/legal.test.ts` |
| 5 | Separate marketing consent | N/A | No marketing messages are sent |
| 6 | Business contact details | **Fixed** | Support page and Terms: FutureX Technical Solutions, Al Wizarat, Bausher, Muscat. Support email futurex.om@outlook.com, Commercial Registration No. 1685674 |
| 7 | Access and deletion | Done | Export Backup / CSV; Delete My Account; delete user; Delete Company; `site/delete-data.html` |
| 8 | Retention limits | Done | Privacy §6 and §9: data stays until deleted; accounting records are kept for 10 years (Oman) |
| 9 | Data minimisation | Done | Only the accounting data the user enters. Permissions: biometrics (optional), the file picker, and the camera and photo library for receipt photos (asked only when the user takes or chooses a photo; microphone disabled). Photos are reduced to 1600 px and stay on the device. Only accounting documents are kept: every scan, upload and photo is read on the device and refused unless it shows an amount and an accounting sign (a text check, not an image classifier; an administrator may attach an unreadable receipt, recorded in the audit log) |
| 10 | SDK and tracking audit | Done | No analytics, crash or ads SDKs. Dependencies in `package.json`; store labels say "Data not collected". Document scanning uses pdf.js and Tesseract (Apache-2.0) bundled in the app (`assets/ocr/`, copied by `scripts/vendor-ocr.mjs`) and run on the device: no CDN, no network call |
| 11 | Trackers before consent / cookie banner | N/A | No cookies or trackers. Web local storage is strictly necessary, so no banner is needed (stated in the privacy policy) |
| 12 | Data processing agreements | N/A | No processor handles user data. Cloudflare and GitHub Pages only serve the files (their own terms apply); no analytics turned on |
| 13 | Sub-processors list | Done | Privacy policy states that there are none, and names Cloudflare and GitHub Pages as hosts |
| 14 | No AI training | Done | No AI service in the app (document text recognition runs on the device); the privacy policy says data is never used to train AI |
| 15 | Children | Done | Terms: 18+, business tool. Privacy §8: not directed at children |
| 16 | Refund policy | Done | Terms §7: the app is free; future purchases are refunded through Apple and Google, without affecting Omani consumer rights |
| 17 | Easy to cancel | N/A (today) | No subscriptions. Terms §7 commits to cancelling in a few taps in the store account |
| 18 | Auto-renewal disclosed | Done | Terms §7, before any paid plan exists |
| 19 | No hidden fees | Done | Free; Terms §7 |
| 20 | In-app purchase for digital goods | N/A (today) | Rule in `CLAUDE.md` |
| 21 | No fake reviews | Done | None in the app, the site, the README or the store listing texts (`docs/STORE_LISTING.md`) |
| 22 | No unsupported claims | Done | "Not approved by the OTA" and "not a Fawtara provider" are stated; `CLAUDE.md` forbids such claims. 18 Nov: every line of the store listing checked against the app (a "company logo on invoices" claim was removed: invoices carry the stamp and signature, not a logo; "Face ID" became "Face ID or fingerprint" for Android). Both descriptions end with: not certified by the Oman Tax Authority, the user stays responsible for their filings |
| 23 | No false SOC 2 or certification | Done | None claimed |
| 24 | No fake timers or scarcity | Done | None |
| 25 | No dark patterns | Done | Consent unticked by default; deletion available in the app; no pre-ticked boxes |
| 26 | Label AI content | N/A | No AI content |
| 27 | Realistic uptime | Done | Terms §8: no uptime promise; the app works offline |
| 28 | Customer logos | Done | No customer names or logos anywhere public. 18 Nov: the demo data names companies that may be real (for example Nama Electricity), so the store screenshots rename every business to a clear sample ("Sample Trading LLC", "Sample Hotel"…) in `scripts/store-screenshots.mjs`. The demo data stays as it is in the UAT build, which only testers see |
| 29 | Colour contrast | **Fixed** | Theme colours darkened to WCAG AA (success, warning, danger, info, draft, muted, accent, UAT banner, tab labels). `e2e/a11y.spec.ts` runs axe on the welcome, home, invoices, invoice, settings and account screens in English and Arabic |
| 30 | Alt text and accessible names | **Fixed** | Every text, number, date and search input now has an accessible name (`aria-label`); axe checks names and roles. 16 Nov 2026: icon-only buttons (remove a line on invoices, journal entries and budgets; the date field's previous day / today / next day; the round "+" button, now in Arabic too) go through `IconButton`, which requires a spoken name, has the button role and a 44pt touch area. (since 12 Nov the start-up spinner also says "Loading"). `e2e/a11y.spec.ts` now also opens a new invoice, journal entry and budget with a line and checks those buttons by name in English and Arabic. Dropdown fields (customer, product, account, role and others) are announced as buttons named "field: chosen value" |
| 31 | Keyboard navigation | **Fixed** | Web: the terms checkbox toggles with Space; a keyboard-only test creates a company |
| 32 | Image, font and icon licences | Done | Icons: Ionicons via `@expo/vector-icons` (MIT). App icon and logo made for Hisab (`assets/brand/`); the "HISAB" lettering is Montserrat ExtraBold (SIL OFL, commercial use allowed). No web fonts in the app |
| 33 | Open-source obligations | **Fixed** | Generated `/hisab/licenses/` page: every shipped package, its licence and the licence texts. Linked in Settings › About and from the Terms. No GPL-only packages (one dual-licensed BSD/GPL package is used under BSD) |
| 34 | DMCA | N/A | No user content is published |
| 35 | Unsubscribe in marketing email | N/A | No email is sent |

## Open items for the owner

- **Lawyer review:** a licensed Omani lawyer reviews `site/terms.html` and `site/privacy.html` before a paid launch.
