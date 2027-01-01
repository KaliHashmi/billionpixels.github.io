# Status (updated 1 Jan 2027)

Where the work stands, so a fresh Claude session can carry on without the old conversation. Update this file whenever something below changes. Private details (Apple case number, Riyada forms, personal data) are in the private repository `FutureX-Oman/company-files`, file `STATUS.md`.

## Live now

| What | Where | State |
| --- | --- | --- |
| FutureX website | futurexoman.com and www (Cloudflare Pages project `futurexoman`) | Live. Last upload 5 Dec 2026, 14:03 UTC: exact cookie wording, language saved only when the visitor presses the button. |
| Hisab public pages | futurexoman.com/hisab/ (terms, privacy, support, delete data, licences) | Live, in the same upload. Linked from the app only, never from the website. |
| ATND public pages | futurexoman.com/atnd/ | Live, from the ATND team's zip of 2 Dec 2026 (`futurex-site/app-pages/atnd/`). |
| Company email | info@futurexoman.com | Receives: Cloudflare Email Routing forwards it to the futurex.om@outlook.com inbox. Sending from it needs Microsoft 365, Google Workspace or Zoho (not set up). |
| Old GitHub Pages addresses | kalihashmi.github.io/billionpixels.github.io/futurex/ and /hisab/ | Forward to futurexoman.com (branch `main`). |
| Hisab web previews | GitHub Pages `hisab-uat/` and `hisab-app/` on `main` | Up to date (published 29 Dec 2026 from ae9a7a3): partial credit notes come off their invoice and can't exceed it, dates never split or cut off, Expense Report heading. Live tests pass on both. |
| Hisab, newest code (working branch only) | `claude/hisab-accounting-app-lxbi0i` | 1 Jan 2027: Settings for every role, blue bottom bar, the nine look-and-order changes the owner approved, plain read-only pages for the owner and accountant, pages that fit tablets and foldables, and scanning that accepts any picture (see `hisab/CHANGELOG.md`). **Not yet** on the web previews or TestFlight: each waits for the owner's approval. |
| Hisab on a simulated iPhone | GitHub Actions "Hisab iPhone Simulator" (`hisab/e2e-ios/`) | **Full test green in both languages** (3fa3a5b, 30 Dec 2026, run 52743569982, no lost taps): main screens, 22 reports, invoice, payment, users and roles, payroll, large text, backup and restore, new company. Includes the 29 Dec fixes. `hisab/e2e-ios/only.txt` makes a short run; delete it for the full test before a release. Scanning with the camera and Face ID need a real iPhone. To watch there: on an overloaded test Mac, a tap 1.5 seconds after a screen opened once did nothing (run 52724649803). |

## Waiting

1. **Apple: individual → organization conversion** of the developer account. **Done, 30 Dec 2026:** the account shows Organization, FutureX Technical Solutions LLC, with the same team as before; Free Apps agreement active. Leave EU countries out of every app's availability (declared not a trader there). `om.hisab.app` and `om.hisab.app.uat` registered 30 Dec 2026. Hisab is linked to Expo (`@atnd/hisab`); **Hisab UAT 1.0.0 (build 3) is on TestFlight since 1 Jan 2027**, ready to test, expires 1 Apr 2027 (1 of January's 15 free iPhone builds used). Later UAT builds start from a cloud session with the owner's approval (`hisab/docs/RELEASE.md`). Next: both iPhones as testers in the group "Team (Expo)", then check the camera scan, Face ID and taps on a real iPhone. **The owner is testing build 3; their findings of 1 Jan 2027 are fixed on the working branch only** (Settings for every role, status labels aligned, blue bottom bar, even shortcut buttons, stamp and signature in Settings, Arabic text boxes, leaving the demo): not yet on the web previews or in a new build, both need the owner's approval. History: Apple verified the owner's ID and FutureX's documents; the owner completed the organization enrollment on 17 Dec 2026 (no new fee; the individual membership's fee carried over). Waiting only for the account to show "Organization". When the account shows "Organization": follow `hisab/docs/STORE_SUBMISSION.md`, "Go-live runbook" (app ID `om.hisab.app`, then EAS, then TestFlight; store builds only with the owner's approval).
2. **Huawei AppGallery:** enterprise account (FutureX, Oman) registered on 8 Dec 2026 and **verified** (Enterprise, FutureX Technical Solutions) by 15 Dec 2026. **Google Play:** organization account open since 9 Dec 2026 (FUTUREX TECHNICAL SOLUTIONS LLC); developer page set up. Hisab created in Play Console on 9 Dec 2026 (package `om.hisab.app`, free). Store images are ready (`hisab/store-assets/`); the pre-submission check passed (`hisab/docs/STORE_SUBMISSION.md`). Set-up paused at 2 of 12 (9 Dec): the owner decided Hisab will become an online, multi-company app on Supabase hosted in Oman, so the privacy, data safety, sign-in and listing answers will change. On 14 Dec the answers that stay the same online were filled in: content rating (all other app types, every answer No: ESRB Everyone, PEGI 3, IARC 3+), target audience 18+ only with minors restricted, ads No, advertising ID No, government app No, financial features none, health none, trader status Yes with terms link https://futurexoman.com/hisab/terms. Store settings (category Business; tags Business, Finance, Productivity; email info@futurexoman.com, website futurexoman.com, no phone) and the English default store listing (texts true for offline and online, icon, feature graphic, 7 screenshots, AI assets not labelled) saved the same day. **Data safety is left blank on purpose** until the online design is final (offline would be "no data collected", online is not), so it can't be submitted wrong. Nothing is uploaded; don't delete the draft app (it holds `om.hisab.app`). Online Hisab plan (draft, waiting for the owner's answers): `hisab/docs/ONLINE_PLAN.md`.
3. **ATND session** (separate repository `FutureX-Oman/atnd-app`): point the app's links to futurexoman.com/atnd/ and use info@futurexoman.com. When it sends a new atnd.zip, replace `futurex-site/app-pages/atnd/` with it, rebuild the upload zip and give it to the owner.

## Owner's to-dos (reminders only)

- Cloudflare: turn on two-step sign-in; delete the stray Worker "square-shape-f91a" if still there; download Cloudflare's data processing agreement for the records; click the domain-verification email if not done.
- Add the licensed activities to the Commercial Registration.

## How we publish

- **Website:** `cd futurex-site && npm run zip:cloudflare -- <path>.zip`, give the zip to the owner. The owner uploads it: Workers & Pages → futurexoman → Create deployment (Preview first if they want, then Production). Check the result with the Cloudflare API (`GET /accounts/d9a33b614c66cc1b7bcaa57fc7625994/pages/projects/futurexoman/deployments`). Never run wrangler (see `futurex-site/README.md`).
- **GitHub Pages (`main`):** only with the owner's approval in chat, each time.
- **Code:** branch `claude/hisab-accounting-app-lxbi0i`, pushed. No pull request unless asked.

## Decisions to respect

Recorded with dates in the files that own them: `CLAUDE.md` (service order, publisher, support email), `hisab/CLAUDE.md` (app ID, legal and store rules), `futurex-site/README.md` (keep the design, no pause button, leave pages.dev, the website never links to app pages, public on Google).
