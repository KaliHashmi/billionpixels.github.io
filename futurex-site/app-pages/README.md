# App pages served on futurexoman.com

Public pages of our apps that live under the company domain but are **not linked from the website** (owner's rule):
they are opened only from inside the apps and from their store listings.

| Folder | Served at | Where it comes from |
| --- | --- | --- |
| (Hisab) | `/hisab/` | Built by `hisab/` (`npm run build:web` → `hisab/web-pages/hisab/`), copied in by `scripts/cloudflare-zip.sh` |
| `atnd/` | `/atnd/` | Built by the ATND project (FutureX-Oman/atnd-app) and handed over as `atnd.zip`; received 2 Dec 2026 (privacy policy version 1.5). Replace the whole folder when ATND sends a new version |

Every upload to Cloudflare must include both, or the apps' links stop working. `npm run zip:cloudflare` does that.
