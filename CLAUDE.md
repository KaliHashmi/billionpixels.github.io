# Repository guide

This repository holds two things:

- `hisab/`: the Hisab accounting app (Expo / React Native). **Read `hisab/CLAUDE.md` before working on it.** It covers the commands, the architecture, the definition of done, and the store and legal guardrails.
- `futurex-site/`: the FutureX company website (Vite + React, English and Arabic). Its `README.md` has the commands, tools, hosting (Cloudflare Pages, never Vercel's free plan) and the launch steps.
- Root files (`index.html`, `app.js.txt`, `styles.css .txt`): the original Billion Pixels page. Leave them alone unless asked.

Service order (owner's rule, 18 Nov 2026): wherever FutureX's services are listed (website, company profile, proposals, any document, English and Arabic), always use this order: 1. Applications (التطبيقات), 2. Artificial intelligence (الذكاء الاصطناعي), 3. Data centres (مراكز البيانات), 4. Telecom infrastructure (البنية التحتية للاتصالات).

Publisher of every app in this account: FutureX Technical Solutions (فيوتشر اكس للحلول التقنية), Al Wizarat, Bausher, Muscat, Commercial Registration No. 1685674. Support email for all apps: info@futurexoman.com (since 2 Dec 2026; it forwards to the futurex.om@outlook.com inbox, and replies still go out from that address).

GitHub organization: the company's code is moving to the `FutureX-Oman` organization (created 16 Nov 2026). ATND moves first. This repository moves only after the company domain (futurexoman.com) serves Hisab's public pages and the FutureX site, because GitHub Pages addresses are not redirected after a move and the store listings link to them. After any move, update the cloud environment, Claude's GitHub access, CI, EAS and Cloudflare connections, and test every public link.

**Start here:** `STATUS.md` says what is live, what is waiting and how we publish. Private status (Apple case, Riyada forms) is in `FutureX-Oman/company-files`, `STATUS.md`. Update both when something changes.

Working rules (owner's, standing):
- `FutureX-Oman/company-files` stays **private**: the CR, ID numbers, personal addresses and emails, the stamp, quotations, the Riyada forms and security evidence never go into this public repository or any public page.
- Nothing goes to `main` (GitHub Pages) without the owner's approval in chat, every time.
- Nothing goes live on Cloudflare except through the owner: Claude builds the zip, the owner uploads it. Never run wrangler in a cloud session.
- The Cloudflare API key lives only in the cloud environment's network secrets (host api.cloudflare.com; send `Authorization: Bearer dummy` and the proxy adds the real key). Never put a key in a file, an environment variable or the chat, and never ask the owner to paste one.

Branches:
- Development happens on feature branches. Never push to another branch without permission.
- `main` is served by GitHub Pages. It also carries the built Hisab web previews (`hisab-uat/`, `hisab-app/`), the public pages (`hisab/`) and `404.html`, all produced by `hisab/scripts/build-web.sh`.

Plugins (enabled in `.claude/settings.json` for every session): `expo`, `andrej-karpathy-skills`, `superpowers` and `claude-code-setup`. Use Superpowers for any non-trivial change: plan, test first, self-review, and verify before saying it is done.

Skills in `.claude/skills/`:
- `watch-video`: watch and listen to videos and audio. It produces frame sheets plus an Arabic or English transcript.
- `legal-launch-checklist`: the 35-item legal, privacy, accessibility and licensing checklist. Run it for every new app and before every release.
- `security-launch-checklist`: the 27-check security review (sign-in, secrets and git history, data access, XSS and injection, files, headers, dependencies, logs, backups, attack test). Run it for every new app and before every release; the result goes in the project's `docs/SECURITY_REVIEW.md`.
- `change-impact`: before every push in **every** project, run `npm run impact` and tell the owner in plain words which screens the change touches and which tests cover it. A project without the script gets it installed first (the skill says how). Master copy of the script is in this folder.
