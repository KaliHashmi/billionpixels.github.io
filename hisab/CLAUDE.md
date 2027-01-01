# Hisab — project guide for Claude

Hisab (حساب) is an offline, bilingual (English/Arabic) accounting app for small businesses in Oman. It is built with Expo + React Native + TypeScript. Books live only on the device. There is no server.

@AGENTS.md

## Commands (run from `hisab/`)

| Task | Command |
| --- | --- |
| All checks (run before every commit) | `npm run verify`: typecheck, lint and Jest |
| What a change affects (before every push) | `npm run impact` (or `-- --since <ref>`): screens, shared code and tests that use the changed files, from the imports. No AI |
| Browser tests (before pushing UI changes) | `npm run test:e2e`: builds the UAT web app and runs `e2e/` with Playwright. `npm run test:e2e:prod` runs the business flows (`e2e/business.spec.ts`: new company, invoices, payments, bills, reports, VAT closing, payroll, users, backup; `e2e/accounting.spec.ts`: credit notes, bank matching, cheques, cash closing, assets, budgets, VAT closing undone) on the production build. `npm run test:e2e:live` runs them against the published UAT site (`LIVE_APP=hisab-app` for the production preview) |
| Performance (before pushing engine or report changes) | `npm run test:perf`: one busy year of books (15,000 documents); saving, payments, reports and app start must stay quick. About two minutes |
| Dev server | `npm start` · `npm run start:uat` · `npm run web` |
| Browser previews and public pages | `npm run build:web` writes the output to `web-site/` (see `docs/RELEASE.md`) |
| Store builds | `npm run build:uat` · `npm run build:prod` · `npm run submit:prod` |
| Add a package | `npx expo install <pkg>`. Never use `npm install <pkg>`. |

## Where things live

- `src/domain/`: the pure TypeScript accounting engine. It has no React and no I/O. Every rule (balancing, lock dates, matching, VAT, payroll, roles) lives here and is unit-tested.
- `src/data/`: persistence (SQLite on native, localStorage on web) and the React store. On the phone every database access goes through `inTurn` in `storage.ts`: two writes at once fail with "database is locked", and no browser test can show it (`__tests__/storage.test.ts` does).
  - Every state change goes through `run()` / `runWith()`.
  - Roles (owner's rule, 29 Dec 2026): administrators do everything; accountants add records and finish drafts, but never change, cancel, reopen or delete what is saved or issued; viewers only read. Such a change passes `requires: 'admin'`, and its button shows only with `can.change` (`usePermissions`). `e2e/permissions.spec.ts` checks every screen. Settings opens for everyone and holds the setup lists (accounts, journals, taxes, terms); Company Settings (`/company`), stamp and signature, users, the audit log, backup, restore and delete are for administrators only.
- `src/app/`: Expo Router screens only. `src/ui/` holds shared components. `src/features/` holds shared screen logic.
- `src/services/`: PDF/HTML documents, files, sharing and backups.
- `src/i18n/ar.ts`: Arabic translations, sorted, with the English text as the key.
  - Every `t('…')` string needs an entry; `__tests__/i18n.test.ts` fails otherwise.
- `site/`: public privacy policy, data-deletion and support pages. Store listings link to them.
- `docs/`: architecture, release steps, the store-submission checklist and the new-app playbook.

## Engineering principles

These are adapted from the Karpathy guidelines. The Karpathy and Superpowers plugins are both enabled in `.claude/settings.json`.
Superpowers adds the workflow: plan before coding, test first, review your own work, and verify (tests, CI, the screen) before reporting a task as done.

1. **Think before coding.**
   - State your assumptions.
   - When a request has more than one reading, ask instead of guessing.
   - Say so when a simpler approach exists.
2. **Simplicity first.**
   - Write the minimum code that solves the asked problem.
   - Add no speculative options, abstractions or features.
3. **Surgical changes.**
   - Every changed line traces back to the request.
   - Match the existing style.
   - Don't refactor neighbouring code; mention it instead.
4. **Goal-driven execution.**
   - Turn the task into a check you can verify: a failing test, a build, or a browser run.
   - Loop until it passes.

## Definition of done

1. `npm run verify` is green.
2. New domain behaviour has a Jest test. A bug fix comes with a test that reproduces the bug.
3. UI changes pass `npm run test:e2e`. New flows get a test in `e2e/`, covering English **and** Arabic (RTL) and each role (admin, accountant, viewer) where it matters.
4. New strings are translated in `src/i18n/ar.ts`.
5. Commits are small and say *why*. Push only to the working branch; never open a PR unless asked.
6. Before pushing, run `npm run impact` and tell the owner in plain words what the change touches (which screens and features) and which tests cover it. If a touched screen has no test, say so and check it by hand.

## Store and legal guardrails (do not break these)

Run the `legal-launch-checklist` skill before every release and whenever a change touches data, payments, marketing, AI, SDKs, accounts or public claims. Keep `docs/LEGAL_CHECKLIST.md` up to date. Run the `security-launch-checklist` skill (27 checks) before every release and whenever a change touches sign-in, roles, storage, files or packages; keep `docs/SECURITY_REVIEW.md` up to date. Changing `site/terms.html` or `site/privacy.html` means bumping `TERMS_VERSION` in `src/domain/legal.ts` and the effective date in `scripts/build_pages.py` together.

The app is listed as **"Data Not Collected"** (App Store) and **"No data collected or shared"** (Google Play). Any change below needs the privacy policy (`site/privacy.html`), the store answers (`docs/STORE_SUBMISSION.md`) and possibly a consent screen updated **in the same change**:

- **Do not add** analytics, crash reporting, ads, session replay, remote logging or any SDK that sends data off the device unless the owner asks.
  - Session recording without consent breaches California's CIPA.
  - It also changes the privacy labels.
- **Do not load** fonts, images or scripts from third-party servers (for example Google Fonts) in the app or in `site/`. Bundle them instead.
  - A Munich court fined a site that loaded Google Fonts remotely, under the GDPR, because that sent visitors' IP addresses to Google.
- **AI features:** before sending any user data to an AI service (OpenAI, Anthropic and others):
  - Show an explicit consent screen that names the provider (App Store guideline 5.1.2(i)).
  - Add an in-app "report AI content" option (Google Play generative-AI policy).
- **Accounts:** any sign-in the app creates must be deletable in the app (App Store 5.1.1(v); Google Play account deletion).
  - Today: `deleteOwnAccount` (My Account), `deleteUser` (admins), and Settings › Delete Company.
  - Keep `site/delete-data.html` accurate.
- **Payments:** digital features sold in the app must use Apple/Google in-app purchase (App Store 3.1.1). Stripe and other web checkouts are only for physical goods or services.
- **Images, icons, fonts:** use only assets we made or that carry a licence allowing commercial use. Record the licence in `docs/ARCHITECTURE.md`.
- **Email:** no marketing email without an unsubscribe link (CAN-SPAM).
- **Encryption:** password hashing only, so `usesNonExemptEncryption: false` stays correct. Adding custom encryption of data changes that answer.
- **Permissions:** request only what a feature uses. Every iOS permission needs a clear purpose string in `app.config.ts`.

## Oman records rules (see docs/OMAN_COMPLIANCE.md)

- A document that has a number is never erased. Drafts never numbered may be deleted; everything else is cancelled (kept) or, for sales tax documents, corrected with a credit note that states its reason. `__tests__/stress.test.ts` enforces this.
- Record user-visible changes to issued documents in the audit log (`run(..., { audit })`).
- Payroll and VAT rules change by decree. Update the defaults, `SI_RATES_CHECKED_ON` and the compliance doc together, with sources.
- Never market or label Hisab as "OTA approved" or "Fawtara certified".

## Store release (see docs/STORE_SUBMISSION.md, "Go-live runbook")

- Waiting for Apple to approve FutureX's organization developer account; the owner will start TestFlight after that.
- **Permanent app ID: `om.hisab.app`** (owner's decision, 29 Nov 2026; UAT `om.hisab.app.uat`, development `om.hisab.app.dev`). Never change it: after the first upload a different ID is a different app.
- First release is iPhone only (`supportsTablet: false`).

## Never

- Edit `ios/` or `android/`. They are generated; configure through `app.config.ts` and plugins.
- Edit `package-lock.json` by hand.
- Commit secrets: `.env*.local`, `*.p8`, `*.jks`, service-account keys.
- Weaken a role check or skip a test to make something pass.
- Put model names or AI-tool identifiers in code, commits or docs.
