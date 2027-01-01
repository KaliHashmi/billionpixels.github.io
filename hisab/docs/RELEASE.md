# Release process

## Environments

| | Development | UAT | Production |
| --- | --- | --- | --- |
| App name | Hisab (Dev) | Hisab UAT | Hisab |
| Bundle id / package | `om.hisab.app.dev` | `om.hisab.app.uat` | `om.hisab.app` |
| Database | `hisab-development.db` | `hisab-uat.db` | `hisab.db` |
| Settings › About | Environment and database lines | Environment and database lines | Hidden (for testers only) |
| Demo company | offered | offered | never |
| Distribution | dev client | internal APK / TestFlight / Play internal track | App Store / Google Play |
| Browser preview | — | `…/hisab-uat/` | `…/hisab-app/` |

The variant comes from `APP_VARIANT`, which the EAS profiles in `eas.json` set.

## Branches and commits

- Work happens on a feature branch. `main` holds the GitHub Pages site (the web previews and public pages) and receives merged work.
- Small commits that explain *why*. Run `npm run verify` before each commit; CI runs the same checks, plus the browser tests, on every push that touches `hisab/`.
- Tag store releases as `hisab-vX.Y.Z`.

## Versioning

- `version` in `app.config.ts` is the user-visible version (semver). Bump it for each store release.
- Build numbers (`ios.buildNumber` and `android.versionCode`) are managed remotely by EAS (`appVersionSource: remote`, `autoIncrement`). Never edit them by hand.

## Release steps

1. `npm run verify`, `npm run test:e2e` and `npm run test:perf`.
2. `npm run build:uat`, then testers validate. You can also publish the browser previews (below); after publishing them, `npm run test:e2e:live` checks the live UAT site.
3. Fix, and repeat until UAT signs off.
4. Bump `version`, update `CHANGELOG.md`, commit.
5. `npm run build:prod` from that commit, then `npm run submit:prod`.
6. Follow `docs/STORE_SUBMISSION.md` in App Store Connect and Play Console.
7. After approval, tag the commit.

Builds can also run from GitHub: **Actions → Hisab → Run workflow** (choose `uat` or `production`, optionally *submit*). This needs the `EXPO_TOKEN` secret.

## Changing a package

Expo's iPhone libraries come ready-made, and each one only fits certain versions of the others. A mismatch isn't an error
when building: the finished app closes at opening, on the simulator and on TestFlight, while the browser version works.
So after any package change, the **Hisab iPhone Simulator** run on GitHub (`.github/workflows/hisab-ios.yml`) must pass
before a store build.

- `expo-image-manipulator` is held at exactly **58.0.15** (28 Dec 2026). 58.0.16 needs `expo-modules-jsi` 58.0.21, and
  `expo` 58.0.20 brings 58.0.20. Release the hold when `expo` is updated, and check the iPhone run.

## Web previews (GitHub Pages) and public pages (futurexoman.com)

```bash
npm run build:web   # writes web-site/ and web-pages/ (support email info@futurexoman.com is the default)
```

Copy the contents of `web-site/` to the root of the `main` branch and push. GitHub Pages serves:

- `/hisab-uat/` and `/hisab-app/`: the browser versions of the app.
- `/hisab/…`: the old public-page addresses, which forward to futurexoman.com/hisab/.
- `/404.html`: boots the app when a deep link is reloaded.

`web-pages/hisab/` holds the pages the app and the stores link to, served by Cloudflare at
`https://futurexoman.com/hisab/` (home, `terms/`, `privacy/`, `delete-data/`, `support/`, `licenses/`). They are uploaded
together with the FutureX website: see "Hosting" in `futurex-site/README.md`. Publish them before a build that links to
them reaches testers or the stores.

The script URL carries a content hash (`hisab.js?v=…`), so testers always load the latest build.

## TestFlight builds (Hisab UAT)

Since 1 Jan 2027 everything needed is stored in the Expo account (certificate, signing profile for `om.hisab.app.uat`, and
the App Store Connect key), and the app's page exists in App Store Connect ("Hisab UAT", Apple ID in `eas.json`). So a build
needs no Apple sign-in and can start from a cloud session, only with the owner's approval each time. The free plan gives 15
iPhone builds a month.

```bash
export EXPO_TOKEN=proxy-injected   # cloud session: the network secret for api.expo.dev supplies the real token
npx eas-cli@latest build --platform ios --profile uat-testflight --non-interactive --auto-submit
```

- The environment must allow `api.expo.dev` and `api.appstoreconnect.apple.com`.
- The certificate and profile expire on 29 Oct 2027.
- Use `npm ci`, never `npm install`: the build server refuses a lock file rewritten by a newer npm. `npx expo-doctor` lists
  newer package versions; see "Changing a package" above before updating any of them.
- **A new app ID** (production, `om.hisab.app`) has no signing profile yet. Run `eas credentials` and sign in to Apple there,
  or link the stored App Store Connect key and certificate to it first, as was done for UAT. Its page in App Store Connect
  is made by hand on the website.

## One-time setup

1. **Expo:** done on 30 Dec 2026. The project is `@atnd/hisab`; its id is in `app.config.ts`.
2. **Apple:**
   - A Developer Program membership.
   - Two App Store Connect apps: production, and UAT for TestFlight only.
   - EAS creates the signing certificates.
3. **Google:**
   - A Play Console account.
   - Two apps.
   - Upload the first AAB by hand.
   - Add a service-account key so `eas submit` can upload.
4. **GitHub:** add the `EXPO_TOKEN` secret.
