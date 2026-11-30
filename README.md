# Techkriti'27 app

Expo SDK 58 · Expo Router · TypeScript. Plan: [docs/PLAN.md](docs/PLAN.md) (read "Revision 2" first).

## Run

```powershell
npm install
npx expo start --web        # web preview with demo data
npx expo start              # Expo Go on a phone (demo data)
```

Organiser mode: Me → Organiser login. In demo mode use `admin`, `volunteer` or `superadmin` with password `demo`. Scanner demo IDs: `TK27-DEMO01` (valid), `TK27-DEMO02` (unpaid).

Server-side pieces to merge into the website repo are in [firebase/](firebase/README.md).

`.env` controls the backend and a fake clock (`EXPO_PUBLIC_FAKE_NOW`) so "Live now", delays and the now-line can be tested before March. Remove the fake clock for release builds.

## Connect the real Firebase project (`techkriti-26-62ec0`, DB `techkriti27`)

1. Firebase console → Android app `org.techkriti.app` → add SHA-1 + SHA-256 for the debug keystore, the EAS keystore (`npx eas-cli@latest credentials`) and later the Play App Signing key.
2. Download `google-services.json` into this folder (it's picked up by `app.config.ts`, which then adds the Firebase + Google Sign-In plugins).
3. In `.env`: `EXPO_PUBLIC_BACKEND=firebase` and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<Web client ID from Auth → Google>`.
4. Build a dev client: `npx eas-cli@latest build --profile development --platform android` (Firebase does not run in Expo Go).
5. Develop against the Emulator Suite or a staging project, never the production DB.

Android maps need `GOOGLE_MAPS_ANDROID_KEY` set at build time (EAS secret).

## Layout

```
src/app/              routes: (tabs)/ index, schedule, competitions, map, profile · pass · competition/[id] · welcome · onboarding · help
src/components/       ui kit, TabBar (floating pill + Pass button), SlotRow, map/ (native map + web schematic)
src/data/             bundled catalog / schedule / POIs (PLACEHOLDER content, see "source" in each file)
src/lib/              clock (fake-able), schedule (live overrides, clash detection, walk time), registrations helpers
src/services/backend/ Backend interface · demo.ts · firebase.ts (same batched writes as the website)
src/store/            prefs (persisted: theme, starred, intro) · session (auth, profile, live data; cached for offline)
```

## Before release

- Replace `src/data/catalog.json` with the website's generated catalog and diff `src/lib/registrations.ts` against the website's version (tkId format, eventIds, error text).
- Real help-desk / medical / security numbers in `src/app/help.tsx`.
- Real POI coordinates (walk the campus) in `src/data/pois.json`.
- Fest dates in `src/lib/clock.ts` (`FEST_DAYS`).
