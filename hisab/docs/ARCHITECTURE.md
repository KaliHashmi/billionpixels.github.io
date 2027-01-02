# Architecture

## Principles

1. **The domain is pure.** `src/domain/` is plain TypeScript: functions that take an `AppState` and return a new one, or throw an `AccountingError` with a user-facing (translatable) message. It has no React, no storage and no dates from the clock unless passed in. This keeps every accounting rule unit-testable and portable to a server later.
2. **One write path.** Screens never change state directly. They call `run(op, options)` or `runWith(op, options)` from `src/data/store.tsx`, which:
   - checks the signed-in user's role (`canCreate`; `requires: 'admin'` for anything saved or issued),
   - runs the domain function,
   - shows validation errors in the user's language,
   - saves only the records that changed (diffed by `src/data/persistence.ts`).
3. **Screens are thin.** `src/app/` holds only Expo Router routes. Shared logic goes in `src/features/` and shared components in `src/ui/`.
4. **Everything is bilingual.** UI text is the English source string wrapped in `t()`. Arabic lives in `src/i18n/ar.ts`. RTL layout is handled by `useT().rtl` and the native I18nManager.

## Folder map

Keep files focused: when a file passes ~400 lines, split it by topic behind the same entry point, as `engine.ts` and `reports.ts` do.

```
hisab/
  app.config.ts        Expo config per variant (development / uat / production), privacy manifest, permissions
  eas.json             EAS build and submit profiles
  CLAUDE.md            rules for AI-assisted work on this repo
  docs/                architecture, release, store checklist, new-app playbook
  site/                public pages (privacy, delete data, support) built into the Pages site
  scripts/             web build and Pages packaging
  e2e/                 Playwright browser tests against the UAT web build (roles, deletion, PDF, every screen EN/AR)
  __tests__/           Jest: engine, Oman VAT/payroll, roles, edit/delete, persistence, i18n, randomized stress test
  src/
    config/env.ts      variant flags, database name, public page URLs
    domain/            accounting engine (pure)
      types.ts           data model
      engine.ts          entry point; re-exports engine/
      engine/            core.ts (lookups, lock dates, sequences) · reconcile.ts (matching, invoice status)
                         documents.ts (post, reset, delete, reverse) · payments.ts (vouchers, cheques) · bank.ts (statements)
      operations.ts      cash closing, payroll
      reports.ts         entry point; re-exports reports/
      reports/           base.ts (items, trial balance) · statements.ts (P&L, balance sheet, cash flow)
                         ledgers.ts (ledgers, aged, audit) · vat.ts (tax report, closing) · dashboard.ts
      management.ts      weekly/monthly owner packs, Oman VAT return
      auth.ts            users, PBKDF2 passwords, lockout, roles, remembered sign-in, user deletion
      branding.ts        company stamp and signature
      template.ts        chart of accounts, journals, taxes; seed.ts demo company
    data/              storage.ts (SQLite) / storage.web.ts (localStorage), persistence diffing, React store
    services/          documents.ts (HTML → PDF), files (share/print/pick), backups, web PDF rendering
    i18n/              translations and language provider
    ui/                theme, components, fields, dialogs, signature pad, legal links
    features/          auth screens, onboarding, entity definitions
    app/               routes
```

## Data and privacy

- **Native:** one SQLite file per variant (`hisab.db`, `hisab-uat.db`, `hisab-development.db`). Test versions have a second file (`hisab-uat-second.db`), so that a company and the demo can stand side by side: `Storage.switchBooks()` chooses the open one, and saving, clearing and preferences reach only that one. The language and the choice itself are kept in the first file. There are two tables: `records(collection, id, data)` and `meta` (settings, sequences and `pref:*` preferences).
- **Web preview:** the whole book is kept in `localStorage`.
- **Nothing is sent over the network.** Files leave the device only through the system share sheet, when the user exports something.
- **Receipt photos** are their own records (`attachments` collection, `src/domain/attachments.ts`), JPEG reduced to 1600 px (1000 px on the web, where `localStorage` is small), and are included in backups.
- **Document scanning** (`src/features/ScanDocument.tsx`): a hidden DOM component (`src/features/DocumentReader.tsx`, a web view on iOS and Android) reads PDFs with pdf.js and photos or scanned pages with Tesseract (English and Arabic). Both are copied from `node_modules` into `assets/ocr/*.bin` by `scripts/vendor-ocr.mjs` on install (`metro.config.js` treats `.bin` as an asset) and loaded from the app itself. The text is turned into a draft by the pure, tested `src/domain/receiptReader.ts`: `readReceipt` (fields), `classifyDocument` (bill, credit note or cash expense, by keywords) and `suggestAccount` (the vendor's last booking, else keywords). Every picture is accepted: one without a readable amount becomes an empty draft bill with the picture attached. Files picked together are queued in `src/features/scanSession.ts` (in memory) and read one by one by `ScanHost` (mounted under the sign-in gate); `/scan` lists them for review. Bills and credit notes are saved as drafts at once; a cash expense opens pre-filled and is saved when the user confirms it.
- **Passwords:** PBKDF2-HMAC-SHA256 with a random salt. Lockout after 5 failed attempts.
- **Delete Company** (`storage.clear()`) erases records, settings and saved sign-in preferences. **Delete My Account** (`deleteOwnAccount`) and **Delete User** (`deleteUser`) remove a user's credentials. Accounting records never reference users.

## Third-party assets and licences

| Asset | Source | Licence |
| --- | --- | --- |
| Icons | Ionicons, through `@expo/vector-icons` | MIT |
| App icon and header logo | Made for Hisab (`assets/brand/`); "HISAB" lettering in Montserrat | Owned; Montserrat under SIL OFL |
| Fonts | System fonts only | — |
| PDF in browser | jsPDF, html2canvas | MIT |
| Reading PDFs | pdf.js (`pdfjs-dist`) | Apache-2.0 |
| Text recognition | Tesseract (`tesseract.js`, `tesseract.js-core`), English and Arabic data (`@tesseract.js-data/eng`, `ara`) | Apache-2.0; data packages MIT |
| Receipt photos | `expo-image-picker`, `expo-image-manipulator` | MIT |

Add a row whenever a new asset or font is added.
