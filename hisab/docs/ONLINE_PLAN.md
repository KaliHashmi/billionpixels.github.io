# Online Hisab: plan (draft, 12 Dec 2026; decisions added 29 Dec 2026)

Status: **proposal. Question 3 in section 2 is answered; questions 1 and 2 are still open.** Nothing is built yet. Supplier, cost and client details are kept in the private company files, not here.

## 1. What changes

Today Hisab is offline: one company per phone, the books in a SQLite file on the device, users and passwords stored in the books, no server.

Online Hisab:
- Each client company's books live on a server in Oman (Supabase, self-hosted), so several people on several phones work on the same books.
- People sign in with a server account that belongs to their company.
- FutureX can set up and adjust each client company (settings per company).
- Store and legal answers change from "no data collected" to "data stored on our servers in Oman" (section 7).

What stays: the accounting engine (`src/domain/`, pure and tested), the screens, both languages, PDFs, scanning on the phone, the Oman records rules.

## 2. Decisions needed from the owner

1. **What "each company needs its own modifications" means.** Two or three real examples decide the design. For example: their own logo and invoice layout (settings), extra fields on invoices (custom fields), features turned on or off, or new screens or reports for one client only (custom development).
2. **Must people create invoices without internet?**
   - *Recommended to start:* the books can be **viewed** offline (the last synced copy stays on the phone), but **saving needs a connection**. This keeps invoice numbers and balances correct with several users.
   - *Full offline writing* (changes queued and sent later) is possible later. It is the hardest part of the project, because two phones offline could otherwise issue the same invoice number.
3. **Who creates company accounts?** **Decided by the owner, 29 Dec 2026:** nobody creates a company in the app. The hosting contract comes first; then FutureX registers each client company and gives it **its own database**. Clients are billed outside the app stores (see 8).
   - Before the public launch, the app's first screen becomes sign-in only: "Create Company" and "Restore from Backup" leave it. The current offline version, where anyone can create a company, is for testing and is not released to the public.

## 3. Proposed design

### 3.1 One database per company (decided 29 Dec 2026)

Each client company gets its own Supabase stack, as ATND does (`lib/tenant.ts` there). This replaces the shared database proposed on 12 Dec.

- **Registering a company** (FutureX only, after the client's contract): create its stack, run the migrations, create its first administrator, add it to the directory. A script does all of it, so every company is set up the same way.
- **Finding the right database:** a company code in the sign-in, looked up in a small public directory that knows only the code, the name, the address and whether the company is active. A client whose contract ended can be switched off there; its books are kept for the 10 years the law asks for.
- **Usernames repeat between companies** ("admin" exists in each), so the code is part of the sign-in; the phone remembers it.
- **Never mixed (owner's requirement, 29 Dec 2026).** Each company has its own users, its own signing keys, its own backups, and its own copy on the phone (kept apart by company code; a change waiting to be sent goes only to the company it was made in). The set-up script checks that a new company's code opens its own, empty database before anyone gets a login.
- **Tested before launch and before every release** with two test companies that use the same usernames: wrong code, a copied sign-in, switching companies on one phone, restoring the other's backup. Every attempt must fail.
- **Separation is physical:** a mistake in one company's rules can't show another company's books. Roles inside the company still need their own SQL tests.
- **Cost of this choice:** about 1.5–2 GB of memory per idle stack, and upgrades and backups once per company, so both have to be automated from the first client.
- **Growing (owner, 29 Dec 2026):** the server is upgraded through the hosting supplier. Ask before it is full: a 16 GB server is for 1–3 companies, so before the 4th signs. An automatic warning for low memory and storage is part of the server set-up.

In the sections below, `company_id` and `memberships` across companies are no longer needed; the schema is simplified in phase 1.

### 3.2 Data on the server

The app already saves records as `(collection, id, data)` plus `settings` and `sequences` (`src/data/persistence.ts`). The server mirrors that, so the engine does not change:

- `companies` (id, name, created_at, active)
- `memberships` (user_id, company_id, role: admin / accountant / viewer)
- `records` (company_id, collection, id, data jsonb, rev, updated_at, updated_by); primary key (company_id, collection, id)
- `company_meta` (company_id, settings, sequences, rev): `rev` is the company's revision number
- `audit_log` (append-only: insert allowed, update and delete refused)
- Storage bucket `attachments/<company_id>/…` for receipt photos, with the same rules
- The `users` collection and password hashes **are not synced**; sign-in moves to Supabase Auth.

### 3.3 Saving: one change at a time per company

Screens keep calling `run()` / `runWith()`; only the save step changes.

1. `run()` applies the operation to the phone's copy, as today, and computes the change (`diffStates`).
2. It sends the change with the revision it started from to one database function, `apply_change(company_id, base_rev, change)`.
3. The function, in one transaction:
   - checks the user's role for every collection touched (a viewer writes nothing; an accountant only adds records and finishes drafts; only admins change, cancel or delete what is saved or issued, and change users or settings);
   - refuses the change if the company's revision moved on (someone else saved first);
   - checks the rules that must hold whatever the phone says: every journal entry balances; a numbered document is never deleted; numbers are unique per journal;
   - writes the records, bumps `rev`, writes the audit entry.
4. If refused because of a newer revision, the app downloads the new records and **runs the same operation again** on the fresh copy, so numbers and balances are always computed from the latest books. The user sees nothing unless the operation itself is no longer valid.

Saving one change at a time per company is what guarantees two people never get the same invoice number. Small companies with a few users won't notice the queue.

**Limit, stated plainly:** the server checks roles and the core invariants, not every accounting rule in the engine. Running the full engine on the server (it is pure TypeScript) is a later step if a client needs it.

### 3.4 Reading and offline viewing

- First sign-in downloads the company's books; afterwards only records with a newer `rev` (on opening the app, on returning to it, and every few minutes; Realtime is optional).
- The copy stays in the phone's SQLite, so reports and screens stay fast, and the books can be viewed offline.
- **To measure first:** the first download for a busy year (the 15,000-document `test:perf` books) over a phone connection.

### 3.5 Sign-in

- Supabase Auth with email and password. Lockout and rate limits come from the server.
- Fingerprint and face unlock stay: they unlock the saved session on the phone.
- A company admin invites users by email and sets their role. "Forgot password" works by email, which needs our own email (SMTP) on the server.
- Deleting an account removes the sign-in and memberships. The books keep the user's name only where the audit trail requires it.

### 3.6 Per-company settings

Settings already exist (company details, stamp, signature, VAT). Depending on the answer to question 1, add: invoice layout options, features on or off, and custom fields. All of these are data per company, with no separate app copies.

### 3.7 Self-hosting parity

Use only what self-hosted Supabase includes: Postgres, Auth, REST, Storage (and Realtime if needed). No cloud-only features. On our own servers we also provide the email service for sign-in mails, backups with **tested restores**, monitoring and upgrades. Migrations live in `supabase/migrations/`, one transaction each, never edited once applied (ATND's rule).

## 4. Moving books online

- An existing offline company moves online when FutureX registers it: its backup file is checked (as `restore` does today) and loaded into its new database.
- No public users exist yet (Hisab isn't on the stores), so there is no forced migration. The offline version is not released to the public (decision of 29 Dec 2026).

## 5. Phases

| Phase | What | Done when |
|---|---|---|
| 0 | Owner's answers to questions 1 and 2; free Supabase test project, made-up data only | Questions answered; project reachable |
| 1 | Server schema, access rules, `apply_change`; SQL tests per role | Every role test passes; a second company is set up by the script and can't be reached from the first |
| 2 | App: sign-in with a company code, remote save and sync, retry on conflict, offline viewing | Existing unit and browser tests pass; new tests for two users saving at once |
| 3 | Receipt photos, audit log, per-company settings | Tests in English and Arabic |
| 4 | Backup upload to move books online; FutureX admin tools to set up clients | A real backup moves online intact |
| 5 | Legal, security, Oman servers, store answers (section 7) | Checklists green; owner approves the launch |

## 6. Test project

- A **free** Supabase project in a FutureX organisation, separate from ATND's live projects. The free plan pauses a project after a period without use; that is fine for testing.
- Made-up data only. Access keys go through the cloud environment's secure secrets, never in a file or the chat.
- It is replaced by the Oman servers before the first real client.

## 7. Legal and store items (before any real client)

- Privacy policy and terms rewritten (`site/privacy.html`, `site/terms.html`), `TERMS_VERSION` bumped in `src/domain/legal.ts` with the effective date in `scripts/build_pages.py`.
- Google Play Data safety and Apple privacy labels: data collected (account email, the company's books), stored in Oman, not shared, not used for tracking.
- Google Play "Sign in details": a real test company and login on the server.
- `site/delete-data.html`: how to delete an account and a company's data on the server, and what must be kept for 10 years.
- A data processing agreement for client companies (FutureX processes their books for them), and a breach plan (reuse ATND's `docs/breach-response-plan.md`).
- Legal checklist and security checklist (all 27 checks, now server-backed), plus Claude Code's built-in `/security-review`.

### Server checks to prove before launch

Each one needs a named file or setting and a test that shows it:

- **Same action sent twice** (double tap, retry after a lost connection): the server records one document.
- **Password guessing:** limits enforced on the server, tried for real on the test project.
- **Backups:** automatic, at least daily, stored apart from the database; a restore is carried out and timed, not assumed.
- **Undoing a bad update:** a tested way back for each database change, and the previous app version keeps working while people update.
- **Attack test** on the test server with made-up data, never on production.

## 8. Payments

If FutureX sells subscriptions directly to companies and the app has no sign-up or purchase screen, Apple's guideline 3.1.3(c) (enterprise services) allows billing outside the App Store. Self sign-up with paid plans inside the app would need in-app purchase. Check the current guidelines before launch.

## 9. Main risks

- Access rules wrong means someone sees or changes more than their role allows: SQL tests per role, a security review and an attack test before launch.
- The first download of a large company's books may be slow: measure in phase 2 and page the download if needed.
- Full offline writing is deliberately out of scope until asked for.
- Running our own servers: backups, restores, upgrades and monitoring become our job (see the private hosting comparison).
