# Server pieces for the app (to merge into the website repo)

The app shares the website's Firebase project, so rules and functions live in the
**website repo** and deploy from there. These files are written to be merged in.

| File | Merge into | What it adds |
|---|---|---|
| `firestore.app.rules` | website `firestore.rules` (techkriti27) | announcements, schedule, catalog, pois (volunteer crowd-only), results, config, passIndex, checkins, auditLog, fcmTokens |
| `functions/app.js` | website `functions/` + `Object.assign(exports, require('./app'))` in `index.js` | `sendPush`, `setRole`, `issuePassToken`, `checkinScan`, `passIndexOnPayment/OnUser`, `onScheduleChange`, `onFcmTokenWrite` |

Steps (on the emulator first, never production):
1. `firebase functions:secrets:set PASS_SECRET` (long random string).
2. Extend `siteAdminLogin` so a `volunteer` / `superadmin` account gets that claim (it currently mints only `admin: true`).
3. Add rules tests for the new collections to `tests/firestore.rules.test.mjs` and run `npm run test:rules`.
4. Seed `pois/{id}` docs from `src/data/pois.json` (volunteers can only update existing POIs).
5. Composite index: none needed yet (all app queries are single-field).
