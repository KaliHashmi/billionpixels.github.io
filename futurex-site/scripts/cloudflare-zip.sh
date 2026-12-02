#!/usr/bin/env bash
# The file the owner uploads to Cloudflare Pages (project "futurexoman"): the FutureX website, plus Hisab's public
# pages under /hisab/ (privacy policy, terms, support, data deletion, licences) from hisab/web-pages/, and the other apps'
# pages from app-pages/ (ATND under /atnd/). The website itself never links to them.
#   npm run zip:cloudflare -- /path/to/futurexoman-website.zip
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(realpath -m "${1:-futurexoman-website.zip}")
pages=../hisab/web-pages/hisab
[ -f "$pages/privacy/index.html" ] || { echo "Build Hisab's pages first: (cd ../hisab && npm run build:web)" >&2; exit 1; }
npm run build
cp -r "$pages" dist/hisab
# Other apps' public pages kept in app-pages/ (ATND); never linked from the website.
for app in app-pages/*/; do cp -r "$app" "dist/$(basename "$app")"; done
rm -f "$out"
(cd dist && zip -qr "$out" .)
echo "Wrote $out"
