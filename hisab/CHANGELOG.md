# Changelog

All notable changes to Hisab. Versions follow [semantic versioning](https://semver.org); store releases are tagged `hisab-vX.Y.Z`.

## [Unreleased] — 1.0.0 candidate

### Settings for every user (1 Jan 2027)
- Accountants and the owner (read-only) can open Settings: they choose the language, reach their password and Face ID, and read the company's details. Only administrators change the company's settings, back up, restore or delete the company.
- Stamp & Signature moved from the Accounting menu into Settings (administrators).

### Scanning accepts any picture (1 Jan 2027, owner's rule)
- Nothing scanned, uploaded or photographed is refused for what it shows. What Hisab can read is filled in; a picture without a readable amount becomes a draft purchase bill with the picture attached, to fill in or switch to a cash expense or credit note. Only a file that cannot be opened (damaged or password-protected) is reported.
- Photos on a bill or voucher are attached at once, for accountants too, and recorded in the audit log. Uploads take any picture format the phone can open.

### Look and order (1 Jan 2027)
- Invoices and bills: one big main button (Confirm, then Register Payment), the other actions in an even grid, and cancelling or deleting on its own below.
- An issued invoice shows its total and the amount due at the top, and its details as plain lines: no grey or empty boxes. Vouchers, payroll, reminders and the VAT return have the same button order.
- Test version: a company and the demo stand side by side on the device. The sign-in page opens the demo from a company, and goes back to the company or to registering one from the demo. Each keeps its own books, users and sign-in; nothing done in the demo, not even Delete Company, reaches the company. The store version has no demo and one set of books, as before.
- Signing in with Enter right after the last letter no longer refuses a right password on a slow phone.
- A double tap on a button no longer opens the line that appears under the finger on the next page; before, only buttons ignored the second tap.
- A long name on a record's own page is shown in full, never cut after two lines.
- New Invoice and New Bill are the first shortcuts on the dashboard.
- Everything a person cannot change (the owner's and the accountant's view of saved records) is shown as plain lines, and empty fields are left out.
- Tablets, open foldables and phones on their side: pages keep a readable width in the middle (720 points); the top and bottom bars stay full width. On every phone the words in the bottom bar fit, also when the phone's own font is wide. In the browser, Arabic dashboard amounts start at the right, under their names. `e2e/phone-layout.spec.ts` checks nine sizes for each role in both languages.
- In a browser the title no longer shows a file name ("moves/index") while a page loads.
- Invoice, receipt, payment, cash book and cheque lists show the customer or vendor first, with the number and dates below.
- The Accounting menu is shorter: the chart of accounts, journals, taxes, payment terms, analytic accounts, users and the audit log are in Settings. The company's own form is a screen of its own, Settings › Company Settings (administrators).
- Reports are grouped by subject and each is listed once. The period a report opens with stands first.
- Amounts stay in one piece ("OMR" never parts from its number); product prices and salaries show their three decimals.
- Date boxes read "01 Jan 2027" like the rest of the app, and take YYYY-MM-DD while typing. Lock dates, the date of supply and the joining date use the same box; the payroll month is chosen from a list.
- A new customer or vendor asks for the name, phone, email and VAT number first, and the notes last.
- "Add a line" appears once, below the last line. The audit log's acceptance of the terms is translated into Arabic.

### Demo company (UAT only)
- The demo's sign-in screen has "Leave the demo and register my company": after a confirmation it erases the demo and returns to the registration screen. It never shows for a registered company.

### Lists and buttons
- The status label (Paid, Overdue, Draft…) lines up with its amount on every list, in both languages. In Arabic, the line under it keeps its order when it starts with an English name, and in a browser the document numbers start at the right edge.
- The shortcut buttons (dashboard, Scan or Upload, cash book, bills, bank) are an even grid: the same size and colour, with their icons lined up.
- In Arabic the text in every text box starts at the right, beside its icon.
- The bar at the bottom is blue like the bar at the top; the open tab has a white mark behind its icon.

### Purchases from paper and Excel
- Import purchase bills and cash expenses from a CSV file (Vendors › Purchase Invoices › Import CSV), with a downloadable template. English or Arabic column names, day-first or ISO dates, VAT 5 / 0 / exempt. Bills are confirmed and numbered, expenses become payment vouchers; bad rows are listed by row number, and a bill already in the books is not imported twice.
- Receipt photos: take or choose a photo of the paper receipt or supplier invoice on any purchase bill, vendor credit note or payment voucher. Photos are reduced in size, kept on the device and in backups; adding and removing them is recorded in the audit log.
- Scan or upload a supplier invoice or receipt (PDF or photo): Hisab reads it on the device and opens a draft bill with the vendor (by VAT number or name), invoice number, date, net amount and VAT filled in. It shows the total on the paper next to its own calculation and lists anything it could not read; the user corrects and confirms. PDFs with text are read exactly; photos and scanned PDFs go through on-device text recognition (English and Arabic). The file is kept as the receipt photo.
- Scanning made simpler: a **Scan or Upload** card on the Dashboard (camera or files); several files at once, read in the background and listed for review; each paper goes to the right place by its words (purchase bill, vendor credit note, or cash expense for till receipts) and can be switched with one tap; the account is remembered from the vendor's last booking, or chosen from words such as fuel, rent or electricity. All rules, no AI service.
- Privacy policy updated for the camera, receipt photos and on-device document reading (terms version 2026-11-08).

### Security (27-check review, docs/SECURITY_REVIEW.md)
- PDF library jsPDF updated from 2.5.2 to 4.2.1 (removes known critical and high advisories); invoices and reports checked in English and Arabic.
- Every printed or PDF document forbids scripts itself, so no script can run in a document. (A first version sandboxed the PDF frame; that stopped Download PDF working in Safari on iPhone and Mac, and was fixed the same day.)
- CSV exports keep cells starting with = + - @ as text, so a name cannot run as a formula in Excel.
- Backups are refused if their records are malformed or a "photo" is not a JPG/PNG image.
- The audit log now records adding a user, role changes and deactivation, password resets and password changes.
- Settings says plainly that a backup file holds all the books and is not encrypted.
- Fixed: Print on the web printed the app screen instead of the document. It now prints the invoice, voucher or reminder itself.

### Phones and text sizes (20-phone test, 8 Dec 2026)
- Dashboard amounts are never cut: on a small Android screen, or with amounts in the millions, the web version cut them to "OMR 1,250.5…"; they now take a second line (the phone apps already shrink them to fit). Labels may take two lines.
- Long button titles (large text, Arabic) wrap inside the button instead of running off the screen; an invoice's status drops under its number instead of being cut; list titles may take two lines; report figures shrink to fit on the phone apps.
- The bottom tab labels keep their size when the phone's text is made larger, like the iPhone's own tab bars (they were cut or clipped).

### Development
- `npm run test:phones`: 25 phone testers (iPhone SE to iPad, foldables and five Huawei phones for AppGallery, English and Arabic, text from normal to 200%, large amounts and long names) go through the main screens and save a screenshot and findings for each, on this computer.
- `npm run impact`: before each push, lists the screens, shared code and tests that use the changed files, worked out from the imports in the code (no AI, nothing to keep up to date). Its own tests run in `npm run verify`.

### Look
- Brand colour changed from purple to FutureX blue (#1E66D0, from the ATND palette) in the app, the app icon, the splash screen, PDF documents and the public pages. White text on it meets WCAG AA (5.4:1).
- New logo: حساب drawn as one geometric line with a cyan coin dot, and HISAB underneath. Used for the app icon, Android adaptive and monochrome icons, splash, favicon and the header. Source files in `assets/brand/`.

### Legal launch checklist (35 items, see docs/LEGAL_CHECKLIST.md)
- Terms of Use page (English and Arabic), linked in the app, the public pages and Settings.
- "I agree to the Terms of Use and Privacy Policy" checkbox before creating a company, restoring a backup or loading the demo. The accepted version, time and person are recorded and written to the audit log. New terms ask the administrator again.
- Privacy policy now names the publisher, states there are no cookies, trackers or sub-processors, names the GitHub Pages hosting, and says data is never used to train AI.
- Business details (FutureX Technical Solutions, Muscat) on the support page and in the terms.
- Open-source licences page listing every shipped package and its licence text.
- Accessibility (WCAG 2.1 AA): darker theme colours for contrast, names on every input, and a keyboard-operable checkbox. Automated axe scan and keyboard-only browser test.

### Oman legal compliance
- Issued documents are never deleted (10-year retention, VAT Law Art. 100):
  - issued sales invoices and credit notes are corrected or cancelled with a tax credit note, which must give a reason;
  - bills, entries, vouchers, payroll and VAT closings are cancelled and kept;
  - undoing a bank match, a cheque clearance or a cash day cancels its entry rather than erasing it.
- Audit Log of cancellations, corrections, edits and user deletions.
- Tax documents:
  - optional Date of Supply;
  - credit note reason and original reference;
  - drafts marked "not a tax document";
  - CANCELLED and CREDITED marks.
- Social Protection Fund:
  - 2026 rates (8% / 14.5% Omani, 2% expatriate employer);
  - OMR 3,000 contribution wage ceiling;
  - separate expatriate rate;
  - a "rates last checked" control.
- Fawtara e-invoicing notice; 10-year retention wording; PDPL controller notice in the privacy policy; `docs/OMAN_COMPLIANCE.md`.

### Added
- Store readiness:
  - Bilingual public pages: privacy policy, delete your data, and support.
  - Privacy Policy and Support links on the welcome, sign-in and account screens.
  - Every user can delete their own account (My Account, confirmed with their password); administrators can delete other users.
  - Delete Company now also erases saved sign-in details.
  - iOS privacy manifest.
  - Unused Android storage, overlay and microphone permissions are blocked.
- Documentation: architecture, release process, store-submission checklist, the new-app playbook and `CLAUDE.md`.
- Keep me signed in (30 days).
- Role-based edit and delete on printable documents: admins edit and delete, accountants delete, viewers read only.
- Company stamp and authorised signature on every PDF.
- PDF download, print and export in the browser previews.
- Logo in the header.
- Arabic-safe switches.

### Changed
- Accounting engine and reports split into focused modules (no behaviour change).
- Browser tests (Playwright) in `e2e/`, run by CI on every push.
- Test tooling moved to `devDependencies`.
- `npm run verify` runs all checks.
