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

Every animation turns off for visitors whose device asks for reduced motion. There are no analytics, cookies, forms or third-party requests: the site only shows contact details. The footer says so ("This website uses no cookies and no tracking"); if analytics are ever added, change that line and add a privacy notice first.

## Link preview

`public/og.png` (1200 × 630) is the picture WhatsApp, LinkedIn and others show when the address is shared, and `public/apple-touch-icon.png` is the icon when the site is saved to a phone's home screen. Previews need the full address of the picture, so `vite.config.js` writes the site address into `index.html`. It defaults to the GitHub Pages demo; for another address build with `SITE_URL=https://your-domain/ npm run build`.

## Hosting (Cloudflare Pages, free plan, commercial use allowed)

Domain: **futurexoman.com**, bought on Cloudflare Registrar on 2 Dec 2026 in the company's name (auto-renew on).

Publishing is done from a Claude session with direct upload, not a Git connection: the site's code lives on the working
branch, and the owner approves every publish in chat.
- API token (owner's Cloudflare account, 1 year): **Pages Write** (account) and **DNS Write** (futurexoman.com only).
  It is saved as a network secret for `api.cloudflare.com` on the "Hisab" cloud environment, never in the repository.
  Wrangler needs the variable set, so give it a dummy value; the proxy puts in the real token:
  `CLOUDFLARE_API_TOKEN=dummy CLOUDFLARE_ACCOUNT_ID=<account id> npx wrangler pages deploy dist --project-name futurex-site`
- First publish: create the Pages project `futurex-site`, deploy `dist` built with `SITE_URL=https://futurexoman.com/`,
  then add the custom domains `futurexoman.com` and `www.futurexoman.com` (www redirects to the main address).

`public/_headers` sets the security headers (content security policy, no framing, HTTPS only).

Owner's decision (30 Nov 2026): no pause button on the moving hero background. Don't propose one again; visitors who turn on "reduce motion" already see it still.
Owner's decision (30 Nov 2026): keep the design as it is. No new sections, photos, product screenshots or layout changes unless the owner asks.

## Before going live

- Remove the `robots` meta tag in `index.html`, the `X-Robots-Tag` line in `public/_headers`, and allow crawling in `public/robots.txt`. They keep the test site out of search engines.
- Add the business activities (telecom, data centres, software, AI) to the Commercial Registration; it currently lists no licensed activities.
- Connect the company domain in Cloudflare Pages, and set `SITE_URL` to it in the build settings so link previews point at the real address.
- Run the `legal-launch-checklist` and `security-launch-checklist` skills.
