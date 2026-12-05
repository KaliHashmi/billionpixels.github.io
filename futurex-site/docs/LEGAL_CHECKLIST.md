# Legal checklist: FutureX website (futurexoman.com)

Run of the `legal-launch-checklist` skill, 2 December 2026, after the launch on futurexoman.com. Website only: the
legal pages say nothing about our apps (owner's instruction). This is not legal advice; a licensed Omani lawyer should
review the pages before any paid campaign.

The site is static: no forms, no accounts, no tracking cookies, no analytics, no third-party requests (checked: a browser
scan of every page made no request outside the site). The only value the site stores is the language choice in local storage, saved only when the visitor presses the language button (5 Dec 2026). Cloudflare may set a strictly necessary security cookie (`cf_clearance`, `__cf_bm`) when it challenges a suspicious visitor; the privacy page says so.

| # | Item | Status | Evidence |
|---|------|--------|----------|
| 1 | Privacy policy | Done | `/privacy/` (EN/AR): who, what is collected (nothing asked for), language choice, hosting, contact messages and their retention, rights under Oman's PDPL (RD 6/2022), complaint to MTCIT, children, changes. Linked in the footer |
| 2 | Terms of use | Fix → Done | `/terms/` (EN/AR, added 2 Dec 2026): who runs the site, information only (not an offer; written contracts prevail), name/logo/content, acceptable use, other services, liability limits as far as Omani law allows, Omani law, Muscat courts, Arabic prevails. Linked in the footer |
| 3 | Accept checkbox | N/A | No sign-up or account on the website |
| 4 | Record acceptance | N/A | Nothing to accept |
| 5 | Marketing consent | N/A | No mailing list or marketing messages |
| 6 | Business contact details | Done | `/legal/`: legal name (EN/AR), LLC, CR 1685674, registered address, email, phone, the domain |
| 7 | Access and deletion requests | Done | No accounts; `/privacy/` says how to ask for access, correction or deletion by email |
| 8 | Retention | Done | `/privacy/`: messages kept as long as the conversation or contract needs, longer only where Omani law requires |
| 9 | Unnecessary data | Done | Nothing is collected; no permissions asked |
| 10 | Third-party SDKs and tracking | Done | None. Libraries are bundled (React, GSAP, Lenis, fonts); CSP `default-src 'self'` in `public/_headers` |
| 11 | Trackers before consent | Done | No tracking cookies or trackers, so no banner. The language choice is saved only when the visitor presses the button, and Cloudflare's security cookie is strictly necessary; both are disclosed in `/privacy/` |
| 12 | Data processing agreements | Done | Cloudflare (hosting) only; its customer DPA is part of its standard terms. Owner: download a copy from Cloudflare's legal pages for the company files |
| 13 | Sub-processors | Done | `/privacy/` names Cloudflare (hosting) and Meta (WhatsApp, when the visitor chooses it) |
| 14 | No AI training | Done | `/privacy/` says personal data is not used to train AI |
| 15 | Children | Done | `/privacy/`: for businesses, not directed at children |
| 16-20 | Payments | N/A | Nothing is sold on the website |
| 21 | Reviews and testimonials | Done | None on the site |
| 22 | Unsupported claims | Done | Copy is factual (`src/i18n/content.js` rule): no "certified", "#1", client names or numbers. Open for the owner: the Commercial Registration lists no licensed activities yet; add telecom, data centres, software and AI before promoting these services widely |
| 23 | Certifications | Done | None claimed |
| 24 | Fake timers or scarcity | Done | None |
| 25 | Dark patterns | Done | No dialogs, sign-ups or pre-ticked boxes |
| 26 | AI-generated content | N/A | The site generates nothing |
| 27 | Uptime promises | Done | None; `/terms/` says the site may sometimes be unavailable |
| 28 | Customer logos | Done | None |
| 29 | Colour contrast | Fix → Done | axe scan of every page, English and Arabic, laptop and phone: no violations. The dimmed services in "What we do" went from opacity 0.4 (2.1:1) to 0.75 (4.6:1), owner's choice 2 Dec 2026 |
| 30 | Alt text and names | Done | axe scan clean on all pages; logo alt text, icon buttons named |
| 31 | Keyboard | Done | Skip link, visible focus, every control reachable (design audit 30 Nov 2026) |
| 32 | Image, font, icon licences | Done | Fonts SIL OFL 1.1; logo, icons and drawings our own; React Bits MIT + Commons Clause (README "Tools and licences") |
| 33 | Open-source notices | Fix → Done | `/licenses.txt`, generated on every build by `scripts/licenses.mjs` (10 notices), linked from `/terms/` and `/legal/` |
| 34 | DMCA / takedown | N/A | Visitors cannot upload content |
| 35 | Unsubscribe link | N/A | No marketing email |
