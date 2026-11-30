# Techkriti'27 Official App — PLAN.md

## Revision 2 (30 Nov 2026): fixes to v1, read this first

These override anything below that disagrees.

1. **One set of collection names.** v1 used three names for the same thing (`events_live` / `app_event_status` / `schedule`, `app_pois` / `pois`, `app_fcm_tokens` / `fcmTokens`). Final names, used in code (`src/services/collections.ts`):
   `announcements`, `schedule`, `catalog`, `pois`, `results`, `checkins`, `auditLog`, `fcmTokens`, `quest` (P1). §4.2 and the "New collections" list are superseded by the rules block in §2.8.
2. **Registration path is client batched writes, not Cloud Functions.** v1 said both ("same Cloud Functions" in §1, "clients never write directly" in §10). The website actually does batched writes validated by rules (§4.3), so the app does exactly that (`src/lib/registrations.ts`). Functions are only for admin/privileged work (`sendPush`, `setRole`, `setConfig`, `onScheduleChange`, `issuePassToken`).
3. **The pass QR needs a signer.** v1 says "user ID + signed token" but nothing signs it. Add callable `issuePassToken` (HMAC of `uid|tkId|validDays` with a secret in Functions config), cached on the device so the pass still works offline. The scanner verifies the HMAC offline by downloading nothing secret: it calls `checkinScan` when online, and when offline it queues the scan and shows "unverified, queued" (amber), never a fake ✅.
4. **Volunteers can't read `payments`.** The scanner needs pass status. Add a derived, read-only `passIndex/{tkId}` (`{uid, name, verified}`) written by a trigger on `payments` and readable by `isStaff()`. Volunteers pre-sync it at shift start for offline gates.
5. **Backend adapter.** All screens talk to `src/services/backend` (one interface). `firebase.native.ts` = real `@react-native-firebase` v27; `demo.ts` = local seed data. The app runs in the web preview / Expo Go with demo data, and in the dev build with Firebase. This lets 3 of 4 devs build UI on Day 1 before SHA keys and `google-services.json` are sorted.
6. **Remote Config fallback.** Kill switches also read from a Firestore doc `config/app` (realtime, offline cached) so an emergency banner shows in seconds, not after the Remote Config fetch interval.
7. **OTA gotcha.** EAS Update only ships JS. Set `runtimeVersion: { policy: "fingerprint" }` and do not add native modules after the Day 11 store build, or OTA updates stop reaching store users.
8. **Fest clock.** Every "now" in the app goes through `src/lib/clock.ts` so QA can set a fake date (`EXPO_PUBLIC_FAKE_NOW`) and test "Live now", reminders and the moving now-line before March.
9. **iOS.** §4.0 says iOS is ignored; §7 submits to the App Store. Decide on Day 1: if no Apple org account by Day 3, ship Android first and iOS as a follow-up.
10. **Read costs.** Schedule and catalog are read via one doc each (`schedule/_all`, `catalog/_all`, arrays) plus bundled JSON, so 60k users cost ~2 reads each per update instead of hundreds.

### Build status
- Day 1 scaffold done: Expo SDK 58, Expo Router (`src/app`), theme tokens, 5 tabs + floating Pass button, Schedule (day tabs, filters, star, clash detection), Competitions (list + detail + register UI), Map (native map / web list), Profile, Pass (QR + max brightness), Help/SOS, demo backend, `registrations.ts` port written from the rules schema.
- Session 2 done: smart "leave now" reminders (on-device, location-aware walk time), FCM topic registration (all / dayN / event_<key>), emergency banner from `config/app`, `eas.json` (dev / preview / production channels), **admin side** (organiser login, Live stats + audit log + emergency banner, Announce with push topic + 10-s undo, Schedule live/delay/venue/cancel editor, Food crowd meter, QR scanner with manual entry + duplicate/unverified/offline states, volunteer role limited to Scan + Food), and server files to merge: `firebase/firestore.app.rules`, `firebase/functions/app.js` (sendPush with 10-min global limit, setRole, issuePassToken, checkinScan, passIndex sync, onScheduleChange, onFcmTokenWrite).
- Session 3 done: **map fixed** (icon font preloaded; web = Leaflet + OSM tiles with dark filter, zoom/pan, labels, tap/search/recenter, no frozen zoom animations; native = Google/Apple Maps with fit-to-campus, falls back to a schematic plot on Android builds without a Maps key; POI coordinates replaced with OpenStreetMap data), **results & brackets** (`results/{id}`: leaderboard + knockout rounds; shown on competition page + "Latest results" on Home; admin Results editor with final flag + optional push), **superadmin Team & roles** card (callable `setRole`), **signed pass QR** via `issuePassToken` cached for offline.
- Session 4 done: **UI research + "Signal" design direction** (`docs/DESIGN.md`, sources inside): darker base, JetBrains Mono for times/IDs/codes, dot-grid header backdrop, `ScreenHeader`, `GlowCard`, `StatusPill`; Home rebuilt as a meaningful bento (next-event hero with mono countdown, pass/map/food/timeline/help tiles with live info, Live-now carousel); Schedule day picker + status pills; Compete numbered cards with category glow; Pass as a physical ticket (notches, perforation, mono stub). Checked in dark + light.
- Session 5: user rejected Signal as too colourful / "AI slop". **Replaced with "Programme"** (`docs/DESIGN.md`, sources inside): greys + one orange signal colour used only for live/changed/now, green only for valid/confirmed, red only for SOS/errors; IBM Plex Sans + Plex Mono; flat surfaces, hairline-divided lists instead of cards, inverted primary buttons, docked tab bar with Pass in the centre slot (the floating button covered list actions). Rebuilt Home, Schedule, Compete, Pass, Welcome, detail, results, map markers.
- Session 6 (user feedback + WhatsApp reference): **liquid-glass chrome** (`ui/glass.tsx`: native `expo-glass-effect` on iOS 26, blur fallback elsewhere), floating glass tab bar with a spring-animated glass lens on the selected tab and Pass in the middle, glass map search/chips/place sheet and back/close buttons; text contrast raised (dim `#D0D0D2`, mute `#9C9CA0`).
- Next (no blockers): apply Programme styling to competition detail, map card, onboarding and admin screens; Catalog editor, Quest + Wrapped (P1, behind flags), offline scan queue indicator, rules unit tests, home-screen widget, accessibility pass.
- What only the user can do is tracked in `../NEEDS-YOU.txt`.
- **Needs the website repo** to finish: replace `src/data/catalog.json` with output of the website's catalog script, and diff `src/lib/registrations.ts` against the real `src/lib/registrations.ts` (tkId format, eventId keys, error messages).

> **Timeline:** 2 weeks build → store submission → live for the 4 fest days
> **Goal:** One app every participant opens 20 times a day during the fest, and it never breaks.

---

## 0. Research summary (what we learned)

| Source | Takeaway for us |
|---|---|
| **techkriti.org** | Next.js site. Routes: `/events`, `/competitions`, `/workshops`, `/hackathons`, `/dashboard`, `/register`. Events open as `/dashboard?event=event:<name>`. Festival Pass has a fee. The app must reuse **the same user account + dashboard data**. |
| **Past editions** | '24: Mar 14–17, ~60k footfall, 1,500+ colleges. '25: Mar 27–30. '26: Mar 19–22 (32nd edition; Robowars, RC racing, big-name talks, Rakshakriti). '27 dates not published yet; most likely mid/late March. Summits: Tech, AI, Rakshakriti, Medtech, Space, E-Conclave, Sustainability, Industry 4.0, Women Panel, Vision 360. |
| **No existing Techkriti app found** on stores, so this is a first. Whatever we ship sets the bar. |
| **Techniche (IIT Guwahati) app** | Schedule, interactive campus map, CA portal, live leaderboards. That's the *baseline* now; we need to beat it. |
| **Techfest (IIT Bombay) app** | ~15k downloads, abandoned after the fest. Has tried beacons and a 3D virtual campus. Lesson: gimmicks are fine, but core utility wins. |
| **Mood Indigo 2025 (IITB)** | Crowd chaos at the gate, 10-hr waits, pre-registrations cancelled. **Lesson:** entry/pass flow + live announcements + crowd info are what save a fest. |

**Biggest risks for the 4 days:** campus network congestion, backend overload at peak (concert night, results), last-minute schedule changes, app store review delays, Google sign-in config mistakes.

---

## 1. Tech stack (decided)

| Layer | Choice | Why |
|---|---|---|
| App | **React Native + Expo (SDK latest, TypeScript)**, Expo Router | Website team already knows JS/TS/Next.js; one codebase for Android + iOS; **EAS Update = push bug fixes OTA during the fest without store review** |
| Build | EAS Build (dev build, not Expo Go, because Google Sign-In needs native code) | |
| Auth | `@react-native-google-signin/google-signin` → `GoogleAuthProvider.credential(idToken)` → **Firebase Auth of the SAME project as techkriti.org** | Same `uid` as website, so the user is the same account automatically |
| Data | `@react-native-firebase/*` v22+ modular API (app, auth, firestore → named DB `techkriti27`, functions, messaging, remote-config, crashlytics) on the **same project** as the website | No new API; port `src/lib/registrations.ts` from the website (see §4.3) |
| Writes that matter (registration, team join, pass) | **Same Cloud Functions the website uses** (or new callable functions shared by both) | Validation stays on the server; web + app can never disagree |
| Live data | Firestore (announcements, live status, results), FCM (push), Remote Config (feature flags / kill switches), Crashlytics | Real-time; Firestore offline persistence comes built in |
| Static fallback | Schedule/competitions/map JSON also published to a CDN (Firebase Hosting / Vercel) | If the API dies, the app still works |
| Local cache | TanStack Query + MMKV persistence | Offline-first |
| Map | `react-native-maps` (Google Maps on Android, Apple Maps on iOS) with **custom dark map style** + our own POI layer from JSON | Free, reliable. Directions = deep link to Google Maps walking mode |
| UI | Reanimated 3, Moti, expo-haptics, Lottie, expo-blur, Skia (gradients) | Modern, fluid feel |
| Admin | **Admin side inside the app** (§2.8), unlocked by the existing admin login (`siteAdminLogin` custom token). Website `/admin` keeps working for desk work (CSV export, bulk review) | Organisers update everything from their phone, on the ground, in seconds |

---

## 2. App structure (5 tabs + Pass)

```
┌ Home ┬ Schedule ┬ Competitions ┬ Map ┬ Profile ┐
               floating 🎟️ Pass button (always 1 tap away)
```

### 2.1 Auth / onboarding
- Splash → 3 quick swipe intro screens (animated) → **Continue with Google**
- After Firebase sign-in, check `users/{uid}` (same doc the website creates):
  - **Doc exists (registered on website)** → load their dashboard, same as website
  - **No doc** → short in-app form (same fields as the website's register form) → write through the same function/rules the website uses
- Skip-login "Explore as guest" (schedule, map, competitions viewable; registering asks for login)

### 2.2 Home (the "Now" screen) — bento-grid layout
- **Live Now / Up Next** cards with countdown timers
- **My next event** card: "Robowars Prelims · L7 · starts in 25 min · 8 min walk" + Navigate button
- Announcements strip (pinned + latest, from Firestore, real-time)
- Quick tiles: Pass, Map, Food, Help
- Highlight carousel: summits, speakers, Pronite

### 2.3 Dashboard / Profile (mirror of website dashboard)
- Profile: photo, name, college, Techkriti ID, Festival Pass status
- **My Registered Competitions**: team name, members, status, round, venue/time
- My Workshops / Hackathons
- Not registered for anything → CTA "Explore competitions"
- Edit profile, logout, theme toggle, notification settings
- Accommodation details (if the website has them)

### 2.4 Schedule
- Day tabs (Day 1–4) + filter chips (Competitions, Workshops, Talks/Summits, Pronite, Exhibitions)
- Timeline view with a "now" line that moves
- ⭐ Star any event → goes into **My Timeline**
- **Clash detection**: warns if two starred/registered events overlap
- Status badges, live from admin: `On time` / `Delayed 20m` / `Venue changed` / `Live` / `Ended`

### 2.5 Competitions
- Category grid (Robotics, Coding, AI/ML, Aero/RC, Business, Gaming, Design…)
- Competition detail: hero image, prize pool, rules (PDF/markdown), timeline of rounds, problem statement, contacts, FAQ
- **Register natively in the app (P0 now)**: solo + team (create team / join with team code), calling the same Cloud Function / Firestore write path as the website. The dashboard updates instantly through a Firestore listener.
  - Anything paid (Festival Pass fee) → open the website payment page in an in-app browser. Payments stay on the web for v1.
  - Fallback if a competition has a special custom form: open `techkriti.org/dashboard?event=...` in the in-app browser
- Live **results / brackets** (Robowars, RC racing, etc.), updated by admin

### 2.6 Map (IITK campus)
- Custom-styled campus map in Techkriti theme colours
- **POI layers (toggle chips):** Event venues · Eateries · Essentials (ATM, medical/Health Centre, washrooms, water, help desk, parking, gates, accommodation halls, shuttle points)
- Tap a venue → which events are happening there right now/next
- Eateries: name, menu highlights, price range, timings, **live crowd status** (🟢 free / 🟡 busy / 🔴 packed, set by volunteers via admin)
- "Navigate" → Google Maps walking directions
- Search bar ("L7", "Hall 5", "Chai")
- POI data comes from one `pois.json` (bundled + CDN updated) → works offline
- **Fully offline base map (upgrade path, inspired by festapp's MapLibre setup):** use `@maplibre/maplibre-react-native` with OpenStreetMap vector tiles of the IITK campus downloaded as an offline pack on first launch. Gives us 100% custom styling (Techkriti colours, our own building labels) and works with zero network. Decide on Day 7: Google Maps (faster to build) vs MapLibre (unique look + offline).

### 2.7 Festival Pass (floating button)
- Fullscreen QR (user ID + signed token), **auto max brightness**, works offline (cached)
- Pass type, name, photo, valid days
- "Add to Google Wallet" (stretch)

---

### 2.8 Admin side (inside the same app)

**Access**
- Profile → "Organiser login" → username + password → calls the existing **`siteAdminLogin`** function (asia-south1) → signs in with the returned custom token carrying `admin: true`. Same credentials as the website `/admin`.
- New roles via custom claims (one small function `setRole`, callable by `superadmin` only):
  - `superadmin`: everything + manage roles
  - `admin` (existing): everything except roles
  - `volunteer`: scanner + crowd meter only
- An admin is signed in as an organiser account, not as a participant. Admin mode = separate tab set (bottom bar switches to admin tabs, red accent so nobody confuses modes). "Switch back" signs out of the organiser account.
- Every admin write also appends to `auditLog/{id}` (who, what, before/after, when) so mistakes can be traced and reverted.

**Admin tabs**

| Tab | What admins can do | Writes to |
|---|---|---|
| **Live** (home) | Today's numbers: registrations, verified passes, check-ins per gate, app users online; pinned alerts | reads only |
| **Announce** | Create/edit/delete announcements (title, body, type ALERT/INFO, optional link/button, pin); **send push** to everyone / one day / one event's registrants / one team | `announcements`; push via callable function `sendPush` (FCM topics), clients can't send FCM directly |
| **Schedule** | Add/edit events and slots (day, start/end, venue), mark **Live / Delayed +N min / Venue changed / Ended**; change auto-notifies registrants | `schedule` |
| **Catalog** | Edit competitions, hackathons, workshops, summits: description, prize, team size, PS link, image, open/close registration, hide/show | `catalog` (see note) |
| **Participants** | Search by name, TK27 id, email, phone, college; view profile, registrations, teams; **confirm/cancel a registration** (uses the website's `setRegistrationStatus`, which fixes `entries` too) | `registrations`, `users.entries` |
| **Payments** | Queue of submitted passes → view receipt image/PDF → **Verify / Reject with reason** (uses the website's `reviewPayment`, which confirms pending registrations) | `payments`, `registrations` |
| **Scan** | Camera QR scanner for gate/venue check-in; shows photo-less card: name, TK27 id, pass ✅/❌, registered for this event?; works offline (queued) | `checkins` |
| **Map & food** | Edit POIs (name, type, coords by long-press on map, timings), set **crowd 🟢🟡🔴** in one tap | `pois` |
| **Results** | Enter round results / winners / bracket per competition; publish → push to registrants | `results` |
| **App control** | Remote Config switches from the app: feature kill switches, force-update version, home banner, emergency banner ("Pronite moved to OAT") | Remote Config via callable function `setConfig` |
| **Team** (superadmin) | Grant/revoke `admin` / `volunteer` to an account | `setRole` function |

**Catalog note:** competitions etc. currently live in the website code (`data.ts`). To make them editable from the app, seed a `catalog/{kind:key}` collection from `data.ts` once; the **app reads Firestore**, and the website switches to reading the same collection (falling back to `data.ts`). Ask the web team; if they'd rather not touch the site before the fest, the app-side catalog still works and the site keeps `data.ts`.

**Rules for admin-only collections** (added to `techkriti27` rules, tested in `tests/firestore.rules.test.mjs`)
```
function isVolunteer() { return signedIn() && request.auth.token.get('volunteer', false) == true; }
function isStaff()     { return isAdmin() || isVolunteer(); }
match /announcements/{id} { allow read: if true; allow write: if isAdmin(); }
match /schedule/{id}      { allow read: if true; allow write: if isAdmin(); }
match /catalog/{id}       { allow read: if true; allow write: if isAdmin(); }
match /pois/{id}          { allow read: if true;
                            allow update: if isStaff() && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['crowd','crowdAt']);
                            allow create, delete: if isAdmin(); }
match /results/{id}       { allow read: if true; allow write: if isAdmin(); }
match /checkins/{id}      { allow read: if isStaff(); allow create: if isStaff(); allow update, delete: if false; }
match /auditLog/{id}      { allow read: if isAdmin(); allow create: if isAdmin() || isVolunteer(); allow update, delete: if false; }
match /fcmTokens/{uid}    { allow read, write: if signedIn() && request.auth.uid == uid; }
```
The existing rules already let admins `get`/`list` users, registrations, teams, payments and update statuses, so Participants/Payments need **no rule changes**.

**New Cloud Functions (asia-south1)**: `sendPush` (admin → FCM topic/tokens), `setRole` (superadmin), `setConfig` (admin → Remote Config), `onScheduleChange` (trigger → auto-push to that event's registrants), `checkinScan` (optional, validates the QR signature server-side).

**Safety**: confirm dialogs on push-to-everyone and on reject/cancel; push preview + 10-second undo before sending; rate limit of 1 global push per 10 min; every action logged.

---

## 3. Unique / impressive features

Priority: **P0** = must ship · **P1** = ship if time allows · **P2** = stretch

| # | Feature | Pri | Why it's impressive |
|---|---|---|---|
| 1 | **Smart reminders with walk-time**: "Leave now, your event at L7 is 8 min away" | P0 | Uses your location + venue; feels magical, very useful |
| 2 | **Live Status Board**: delays, venue changes, results pushed in real time + push notifications to only the affected users | P0 | Solves the #1 fest pain (outdated info) |
| 3 | **Offline-first everything** (schedule, pass, map, my events) | P0 | Campus network dies at peak; our app doesn't |
| 4 | **Clash detection + My Timeline** | P0 | Simple, no other fest app does it |
| 5 | **Food crowd meter** at eateries (volunteer-updated) | P1 | Saves people 30-min queues |
| 6 | **Live brackets & leaderboards** for competitions | P1 | Spectators follow Robowars like a sport |
| 7 | **Techkriti Quest**: QR codes hidden at venues/stalls; scan to collect badges, live leaderboard, prizes | P1 | Pushes footfall to sponsor stalls (sponsors will love it), gamifies the fest |
| 8 | **Techkriti Wrapped**: end-of-fest shareable story card (events attended, badges, competitions, km walked) | P1 | Free Instagram marketing on Day 4 |
| 9 | **Team Finder**: "Need 1 ML person for Hackathon" board, join with a request | P2 | Solves the solo-registrant problem before the fest |
| 10 | **Ask Techkriti** AI assistant (FAQ + schedule + map data, RAG over our JSON) | P2 | Wow factor; hide behind a feature flag in case it misbehaves |
| 11 | **Home-screen widget**: "Next event in 20 min" | P2 | Rarely seen in college apps |
| 12 | **SOS / Help**: one-tap call to help desk, medical, security; lost & found | P0 | Safety; essential for 60k people |
| 13 | **Volunteer mode / scanner** (role via Firebase custom claim): scan attendee pass QR at gates and venues → marks check-in in Firestore, shows ✅/❌ instantly, works with flaky network (queue scans, sync later) | P0 | Fast gates avoid Mood Indigo-style queues; check-ins also power the crowd heatmap + Wrapped *(idea from festapp)* |
| 14 | **Workshop slots with capacity + waitlist**: auto-promote from waitlist with a push notification | P1 | No overbooking; fair *(idea from festapp)* |
| 15 | **Accommodation & reception info** in Profile: allotted hall, room, check-in desk location on the map, contact | P1 | Outstation participants' top question *(idea from festapp)* |
| 16 | **Theme from Remote Config**: accent colours, home banners and the event list driven by config | P1 | Reskin for the '27 theme or reuse for Antaragni/E-Summit next year without a release *(idea from festapp's per-tenant branding)* |

---

## 4. Shared Firebase integration (website + app on one project)

**No new REST API is needed.** The app is just a second client of the same Firebase project.

### 4.0 Console audit (30 Nov 2026), project `techkriti-26-62ec0` ("Techkriti-27")

- **Plan:** Blaze ✅ (no spend cap → add a budget alert)
- **Auth providers:** Email/Password, Phone, Google ✅
- **Android app already registered:** `org.techkriti.app` (App ID `1:497311286543:android:7f06ba596f301ac804aa7a`). **No SHA fingerprints yet** → Google sign-in fails until added. iOS ignored for now.
- **Two Firestore databases:**
  - **`techkriti27`** ← the live '27 website uses this. **The app must use it too:** `getFirestore(getApp(), 'techkriti27')` (named DB, needs `@react-native-firebase` v19+). Strict, well-written rules ✅
  - `(default)` ← old Techkriti'26 data (users, registrations, receipts…). Its rules are still `allow read, write: if true` → **lock it** (`allow read, write: if false;`, or archive/export then delete) since it still holds last year's participants' emails/phones.
- **Admins:** `siteAdminLogin` function mints a custom token with `admin: true` → `isAdmin()` in rules. Reuse this claim for the app's admin + volunteer features.
- **App Check:** not configured yet.

### 4.1 Schema of `techkriti27` (from its rules)

| Collection | Doc ID | Fields (exact, rules use `hasOnly`) | Notes for the app |
|---|---|---|---|
| `users` | `uid` | tkId (`TK27-XXXXXX`), email (= verified Google email, lowercase), name, phone, college, city, year, gender?, entries (0 on create), createdAt (= serverTimestamp), referredBy? (`CA-…`) | No doc → onboarding form. Only name/phone/college/city/year/gender editable. tkId is generated client-side (same function as website). |
| `registrations` | `{uid}_{eventId}` | uid, eventId (`competition:…` / `hackathon:…` / workshop…), mode (`individual`/`team`), teamId (null or code), status (`pending`, or `confirmed` only if pass verified), createdAt | Create-only. For `competition:`/`hackathon:` events, **same batch must increment `users.entries` by 1**. Users can't withdraw (admins cancel). Lenovo hackathon registers only from its own page. |
| `teams` | 6-char code `[A-Z0-9]{6}` | eventId, name, leaderUid, maxSize (2–10), members[uid], names[name], createdAt | **Create team** = batch {team + leader's registration with teamId}. **Join** = batch {append self to members+names + own registration}. `get` by code allowed for any signed-in user. |
| `payments` | `uid` | uid, reference (SBI Collect ref), amount, paidOn (`YYYY-MM-DD`), status (`submitted` → admin sets `verified`/`rejected`), submittedAt (+ reason, reviewedAt, reviewedBy) | **Festival Pass valid ⇔ `status == 'verified'`.** Resubmit only after rejection. |
| `paymentRefs` | reference | uid, createdAt | Claimed in the same batch as the payment, so a reference can't be reused |
| `receipts` | `uid` | type (`image/jpeg`/`application/pdf`), data (base64 data URL ≤ ~950 KB), uploadedAt | Receipt upload can be native in the app (compress the image first) |
| `lenovoRegistrations`, `lenovoSubmissions`, `aiKaushalClicks` | `uid` | event-specific | Closed hackathons; skip in app (link to website) |
| `admins` / `admin` | email | bcrypt hash | Never touched by the app |
| everything else | — | **denied** (`/{document=**}: if false`) | **Our app-only collections need new rules added to this file** (see 4.2) |

**Not in Firestore:** the competitions list (name, `eventId`, category, team size/`maxSize`, rules, prizes) and the schedule live in the website code (`src/...`). Need the repo → move them to a shared `competitions` collection or a JSON both site and app read.

### 4.2 Rules we add for app features (to the `techkriti27` rules file, reviewed by web team)
```
match /events_live/{id}   { allow read: if true;  allow write: if isAdmin(); }   // announcements + event status
match /pois/{id}          { allow read: if true;  allow write: if isAdmin(); }   // map + food crowd meter
match /results/{id}       { allow read: if true;  allow write: if isAdmin(); }
(full list with admin rules in §2.8)
```
(`isVolunteer()` = new custom claim `volunteer: true`, minted the same way as `admin`.)

**App registration = same batched writes as the website**, so rules keep both clients honest. Best: copy the website's register/team/payment helper functions (TS) into a shared module and reuse them in the app.

### 4.3 Website code findings (`origin-of-transformation/` in the techkriti-27 repo)

Next.js 16 + Firebase JS SDK v12, no backend of its own. Everything the app needs is in a few files:

| File | What it has | App reuse |
|---|---|---|
| `src/lib/registrations.ts` | The **whole flow**: `CATALOG` (everything registrable, id = `kind:key`), `createProfile` (TK27 id), `registerIndividual`, `createTeam`, `joinTeam` (transaction), `watchMyRegistrations`, `watchTeam`, `watchMyPayment`, `submitPayment`, `prepareReceipt`, `friendlyError`, validators/regex | **Port almost line-for-line** into `app/src/lib/registrations.ts`. Only changes: Firebase import path, `crypto.getRandomValues` → `expo-crypto`, canvas image shrink → `expo-image-manipulator`, `FileReader` → `expo-file-system` base64 |
| `src/lib/firebase.ts` | `getFirestore(app, NEXT_PUBLIC_FIREBASE_DATABASE_ID)` = `techkriti27`, emulator switch | Same pattern + same emulator ports for dev |
| `src/components/competitions/data.ts` | 26 competitions: key, group (Technical/Entrepreneurial/Misc), category (Robogames, Takeoff…), line, prize, team ("2–6"), accent colour, `types` (Robowars 8/15/30 kg, Grand Prix Nitro/Electric → each class registers separately via `classKey`) | Competitions tab data, **accent colours = per-category theming in the app** |
| `competitions/details.ts`, `problemStatements.ts` | Full descriptions; PS PDFs at `/competitions/ps/<file>.pdf` | Detail screen + "Problem statement" button (open PDF from techkriti.org) |
| `hackathons/data.ts`, `workshops/data.ts` (list commented out: coming soon), `events/data.ts` (10 summits, `when`/`where` = **TBA**) | — | Same |
| `functions/index.js` | `creditReferral`, `backfillReferrals` (CA points on `users.referredBy`), `siteAdminLogin` (callable, asia-south1, mints `admin: true` token), Lenovo sheet sync/zip | Referral works automatically if the app writes `referredBy`; extend `siteAdminLogin` (or a sibling) for a `volunteer` claim |
| `tests/firestore.rules.test.mjs` | Rules tests on the emulator (`npm run test:rules`) | Add tests for the app's new collections here |

**Key decisions from this**
1. **Firebase SDK in the app:** `@react-native-firebase` v22+ (modular API, almost identical to the web SDK's function names, so the port is cheap) for native Google sign-in, **offline persistence**, named DB `techkriti27`, FCM, Crashlytics, Remote Config.
2. **One catalog for site + app:** add a tiny script to the website build that writes `public/app/catalog.json` from `CATALOG` + details + prizes + PS links. The app bundles a copy (offline) and refreshes from `techkriti.org/app/catalog.json`. No duplicated data, and organisers edit `data.ts` once.
3. **Schedule doesn't exist yet** (all `TBA`). Create it as an admin-managed `schedule` collection (eventId, day, start, end, venueId, status, delayMin) with the admin page editing it, so both site and app show live times. Venue ids link to map POIs.
4. **Registration rules = the website's.** Same eventIds, same batched writes, so `friendlyError` messages, entries counting, confirmed-if-pass-verified all behave identically. Withdrawal stays admin-only.
5. **Festival pass in app:** show `payments/{uid}.status` (submitted / verified / rejected + reason); submit reference + receipt natively (camera/gallery → compress to ≤900 KB JPEG). Fee amount is still `TBA` in code.

### 4.3 Day 1 setup
- Add **SHA-1 + SHA-256** to the existing Android app `org.techkriti.app`: debug keystore, EAS keystore, **Play App Signing key**
- Download `google-services.json`; use the project's **Web client ID** as `webClientId`
- Create a **staging project** (or use the Emulator Suite) with a copy of the rules + a few fake docs
- Budget alert on Blaze

**New collections (app-only, don't touch website data)**
```
events_live/{id}          announcements + event status (needs new rule, see 4.2)
app_event_status/{eventId} status (on_time|delayed|venue_changed|live|ended), delayMin, newVenue
app_pois/{id}              name, type, lat, lng, timings, crowd(green|yellow|red)
app_results/{compId}       bracket / leaderboard JSON
app_quest/{uid}            badges, points (P1)
app_fcm_tokens/{uid}       tokens[], topics[]
```

**Rules & safety**
- `techkriti27` rules are already strict ✅. Lock the old `(default)` DB. App uses the same batched writes as the website, so the rules validate both clients.
- Turn on **App Check** (Play Integrity + App Attest) so only the real app/site can hit Firestore and Functions.
- Use a **staging Firebase project** (or emulator suite) for development. **Never test on the production DB** that holds real registrations.
- Index check: add composite indexes for schedule queries (day + startTime, category + day).
- Watch read costs: schedule/competitions are fetched once and cached (Firestore persistence + bundled JSON); no listeners on big collections, only on the user's own docs + announcements + event status.

---

## 5. UI / design direction ("unique and modern")

- **Theme:** dark-first, deep near-black (`#0A0A0F`) base, with **one electric accent gradient** (swap to match the official Techkriti'27 theme/brand once released, via theme tokens only).
- **Layout:** bento-grid home, large rounded cards (24px radius), floating pill tab bar with blur.
- **Type:** a bold display font (Space Grotesk / Clash Display / Unbounded) for headings + Inter for body. Huge numbers for countdowns.
- **Motion:** shared-element transitions (card → detail), spring animations, haptic taps, animated "now" line in the schedule, Lottie confetti when you register or win a badge.
- **Details that feel premium:** glassmorphism on the pass card, a subtle animated gradient behind the QR, skeleton loaders (no spinners), pull-to-refresh with custom animation, light mode supported.
- **Accessibility:** contrast ≥ 4.5:1, dynamic font size, tap targets ≥ 44px.
- **Before coding:** 2-day Figma sprint for Home, Schedule, Competition detail, Map, Pass.

---

## 6. "Zero trouble during the 4 days" checklist

**Reliability**
- [ ] Offline cache for schedule, competitions, POIs, pass, my registrations
- [ ] CDN JSON fallback if the API is down (app tries API → CDN → cache)
- [ ] Firebase Remote Config **kill switches** for every P1/P2 feature
- [ ] **EAS Update channel `production`**: hotfix JS bugs in minutes; test the OTA flow before release
- [ ] Force-update / minimum-version check
- [ ] Crashlytics/Sentry + alerts to a team Discord/Slack channel
- [ ] Rate limits + caching headers on API; load-test with k6 (simulate ~5k concurrent at concert time)
- [ ] Push notification topics (per event, per day, all) so we don't spam everyone

**Store & release**
- [ ] Play Console + Apple Developer accounts ready **on Day 1** (Apple org account can take days)
- [ ] Submit to stores by **Day 11**; iOS review can take 1–3 days
- [ ] Privacy policy page, data-safety form, test account for Apple reviewers
- [ ] Internal testing track with ~30 volunteers

**Operations during fest**
- [ ] Admin panel training for core team + volunteers (announcements, delays, crowd status)
- [ ] On-call roster: 1 dev online every shift, a runbook for "API down", "wrong push sent", "schedule wrong"
- [ ] Pre-written push templates (venue change, delay, rain, Pronite gate open)
- [ ] Monitor dashboard: active users, crash-free %, API latency

---

## 7. 14-day timeline

| Day | Work |
|---|---|
| 1 | Repo, Expo setup, EAS, add Android/iOS apps to the **existing** Firebase project + staging project, SHA keys, store accounts. Port `registrations.ts` + catalog JSON script (§4.3). |
| 2 | Figma: design system + 5 key screens. Theme tokens, fonts, component library (Card, Chip, Button, Badge, Skeleton). |
| 3 | Google Sign-In end to end + onboarding + new-user form. Navigation shell (tabs + pass button). |
| 4 | Schedule tab (day tabs, filters, timeline, star, clash detection), CDN/JSON data layer + offline cache. |
| 5 | Competitions list + detail + **native registration** (solo/team/join code) through the shared Cloud Functions. |
| 6 | Profile/Dashboard: registered competitions, teams, pass status. Festival Pass QR screen. |
| 7 | Map: custom style, POI layers, search, venue→events, navigate. Collect POI coordinates on campus (walk it!). |
| 8 | Home bento screen, announcements (Firestore realtime), FCM push + topics, smart reminders. |
| 9 | **In-app admin side**: organiser login, Announce + push, Schedule/status editor, Payments verify, Participants, Scan. New rules + functions (`sendPush`, `setRole`, `onScheduleChange`) + rules tests. |
| 10 | Admin: Catalog editor, Map & food, Results, App control, audit log. P1 features (Quest, Wrapped) only if on track. Polish. |
| 11 | **Feature freeze.** Bug bash with 30 testers. Load test. Submit to Play + App Store. |
| 12 | Fix review feedback, test OTA update, kill switches, offline mode (airplane-mode test). |
| 13 | Real data entry (all events, venues, POIs). Admin training. Runbook. |
| 14 | Public release, launch posts, QR posters around campus linking to the store. |

*(If the fest is in March, the 2-week build finishes far ahead; use the extra time for P2 features and a soft launch before the fest so registrations also come through the app.)*

---

## 8. Team split (assuming 3–4 devs)

- **Dev A:** auth, profile/dashboard, API integration, registration
- **Dev B:** schedule, home, notifications, offline layer
- **Dev C:** map, POI data, pass, Quest
- **Dev D / designer:** Figma, design system, animations, admin panel

---

## 9. Folder structure

```
app/                    # Expo Router
  (auth)/login.tsx, onboarding.tsx
  (tabs)/index.tsx, schedule.tsx, competitions/, map.tsx, profile.tsx
  pass.tsx  event/[id].tsx  competition/[id].tsx
src/
  api/        client.ts, endpoints.ts, queries/
  components/ ui/ (Card, Chip, Badge...), schedule/, map/
  theme/      tokens.ts, fonts.ts
  store/      auth.ts (MMKV)
  lib/        notifications.ts, remoteConfig.ts, location.ts
  data/       pois.json, fallback-schedule.json
admin/                  # Next.js admin panel
```

---

## 10. Reference: festapp (github.com/festappnet/festapp) review

**Verdict: borrow ideas, don't fork.**
- Stack mismatch: Flutter + self-hosted Supabase/Postgres RPCs + Cloudflare, while we're on React Native + the website's existing Firebase. Its domain/sync code (`packages/festapp_core`) is tied to Supabase, so porting it would cost more time than building.
- It's a multi-tenant ticketing/seating platform (bank-transfer matching, reserved seating, PDF tickets, songbooks). Most of that isn't needed for Techkriti.
- MIT license, so small pieces/ideas can be reused with attribution.

**What we're taking from it**
| festapp idea | Our version |
|---|---|
| Offline event data + offline venue maps (sembast cache, flutter_map/MapLibre) | Offline-first cache + optional MapLibre offline campus map (§2.6) |
| QR tickets + browser scanner for admission | Pass QR + **volunteer scanner mode** with offline queue (#13) |
| Business rules in server functions (Postgres RPCs) | All registration/check-in logic in Cloud Functions; clients never write directly |
| Personal program | My Timeline + clash detection (#4) |
| Workshop signup with capacity | Workshop slots + waitlist (#14) |
| Accommodation/reception, volunteer coordination | Accommodation info (#15); volunteer roles via custom claims |
| Per-tenant branding via config | Remote-Config-driven theme (#16) |
| `docs/` runbooks | `docs/runbooks/` for API down, wrong push, schedule wrong, scanner offline |
| Deep links (`app_links`) | Expo Router deep links: `techkriti.org/competitions/x` opens in the app; QR posters around campus link to screens |

## 11. Open questions

1. ✅ Official app, same Firebase project as the website.
2. Techkriti'27 dates and theme/brand assets?
3. ✅ Registration = batched client writes to the `techkriti27` DB, validated by rules.
4. Can the old `(default)` database ('26 data, open rules) be locked or archived?
5. ✅ Catalog is in `src/components/*/data.ts`; schedule doesn't exist yet. Who owns creating it (dates, venues)?
6. Festival fee = SBI Collect payment + reference + receipt, admin-verified. OK to support this submission natively in the app?
7. Who in the Techkriti team owns the admin panel during the fest? (Admin panel can live inside the existing website under an `/admin` route with Firebase custom claims.)
