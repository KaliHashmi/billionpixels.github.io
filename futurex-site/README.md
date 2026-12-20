# FutureX website

The company website of FutureX Technical Solutions LLC (CR 1685674), in English and Arabic. One page: four separate services (applications, artificial intelligence, data centres, telecom infrastructure; always in this order), the company's own products (Hisab, ATND), how a project runs, why FutureX, and contact details. Each service has an "Ask about this service" link that opens WhatsApp with the service name filled in.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install the tools (once) |
| `npm run dev` | Run the site locally while editing |
| `npm run build` | Build the real site into `dist/` (for Cloudflare Pages) |
| `npm run build:preview` | Build the private preview into `dist-preview/` (fonts and images inlined) |
| `npm run verify` | Check the site builds, and test the impact script |
| `npm run impact` | Before every push: which files the change touches (the `change-impact` skill). The site is one page, so a change in `src/` touches the whole page: check it in English and Arabic, on a phone and a laptop. |

All words, in both languages, are in `src/i18n/content.js`. Keep English and Arabic in step, and keep claims factual: services offered, no invented clients, projects or numbers.

## Tools and licences

| Tool | Used for | Licence |
| --- | --- | --- |
| GSAP (ScrollTrigger, SplitText) | Text and scroll animation | GSAP standard licence: free, including commercial use |
| Lenis | Smooth scrolling | MIT |
| React Bits: Threads, SpotlightCard (`src/components/`) | Hero background, product cards | MIT + Commons Clause (`src/components/REACT-BITS-LICENSE.md`): free inside a site; the components may not be resold on their own |
| Montserrat, IBM Plex Sans / Sans Arabic / Mono | Type, bundled with the site | SIL Open Font License |

Every animation turns off for visitors whose device asks for reduced motion. There are no analytics, tracking cookies, forms or third-party requests: the site only shows contact details. The footer says so ("This website uses no tracking cookies and no analytics"; Cloudflare's strictly necessary security cookie is disclosed on the privacy page); if analytics are ever added, change that line and add a privacy notice first.

## Link preview

`public/og.png` (1200 × 630) is the picture WhatsApp, LinkedIn and others show when the address is shared, and `public/apple-touch-icon.png` is the icon when the site is saved to a phone's home screen. Previews need the full address of the picture, so `vite.config.js` writes the site address into `index.html`. It defaults to the GitHub Pages demo; for another address build with `SITE_URL=https://your-domain/ npm run build`.

## Hosting (Cloudflare Pages, free plan, commercial use allowed)

Domain: **futurexoman.com**, bought on Cloudflare Registrar on 2 Dec 2026 in the company's name (auto-renew on).

Email: **info@futurexoman.com** forwards to futurex.om@outlook.com (Cloudflare Email Routing, set up 2 Dec 2026; MX, SPF and
DKIM records in the zone). It can only receive: replies still go out from futurex.om@outlook.com. Sending from the
domain needs a mail service (Microsoft 365, Google Workspace or Zoho) later. Other addresses are dropped.
DMARC (added 20 Dec 2026, owner's approval): TXT `_dmarc` = `v=DMARC1; p=none; rua=mailto:info@futurexoman.com`,
monitoring only. When a mail service sends from the domain, add its SPF and DKIM first, then tighten to `p=quarantine`.
If the domain still sends nothing by then, `p=reject` stops others faking @futurexoman.com.

Google Search Console: futurexoman.com is a verified Domain property (8 Dec 2026, Google account futurex.om@outlook.com),
through a `google-site-verification=` TXT record in the zone. Keep that record: Google Play's organization account uses
it to prove the company owns its website.

Publishing is done from a Claude session with direct upload, not a Git connection: the site's code lives on the working
branch, and the owner approves every publish in chat.
- API token (owner's Cloudflare account, 1 year): **Pages Write** (account) and **DNS Write** (futurexoman.com only).
  It is saved as a network secret for `api.cloudflare.com` on the "Hisab" cloud environment, never in the repository.
  Use it with `curl -H "Authorization: Bearer dummy" https://api.cloudflare.com/client/v4/...`; the proxy puts in the
  real token. Account ID `d9a33b614c66cc1b7bcaa57fc7625994`. Pages project: **futurexoman** (futurexoman.pages.dev).
- Uploading files does **not** work from a cloud session: `wrangler pages deploy` uploads with a temporary key of its
  own, and the proxy replaces it with the saved token (error 8000013). So `npm run build`, zip the contents of `dist/`,
  and the owner uploads the zip: Workers & Pages → futurexoman → Create deployment. The API (custom domains, DNS,
  settings) works from the session. Don't run wrangler here: it also rewrites package.json, vite.config.js and
  .gitignore and adds a wrangler.jsonc ("autoconfig"); undo those if it ever runs.
- Custom domains: `futurexoman.com` and `www.futurexoman.com`. The canonical link in `index.html` names the main address.
- Upload file: `npm run zip:cloudflare -- <file.zip>`. It holds the website, Hisab's pages (`/hisab/`) and the other apps'
  pages in `app-pages/` (`/atnd/`); see `app-pages/README.md`. The website never links to the app pages.
- Upload to **Preview** first (branch `preview`, address preview.futurexoman.pages.dev), check it, then to Production.

`public/_headers` sets the security headers (content security policy, no framing, HTTPS only).

Owner's decision (30 Nov 2026): no pause button on the moving hero background. Don't propose one again; visitors who turn on "reduce motion" already see it still.
Owner's decision (2 Dec 2026): leave futurexoman.pages.dev as it is (no redirect, no Access lock); the canonical link names futurexoman.com. Don't propose it again.
Owner's decision (30 Nov 2026): keep the design as it is. No new sections, photos, product screenshots or layout changes unless the owner asks.

## Launch (2 Dec 2026)

- Done: search engines allowed (no `robots` meta tag, no `X-Robots-Tag`, `robots.txt` allows all), `SITE_URL` is
  futurexoman.com by default, canonical link added. Owner's decision: public on Google.
- Still for the owner: add the business activities (telecom, data centres, software, AI) to the Commercial Registration; it currently lists no licensed activities.
- Done: futurexoman.com and www.futurexoman.com are custom domains of the `futurexoman` Pages project (proxied CNAMEs to futurexoman.pages.dev). First upload 2 Dec 2026.
- Run the `legal-launch-checklist` and `security-launch-checklist` skills.
