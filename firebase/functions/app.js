/**
 * Cloud Functions for the Techkriti'27 app (docs/PLAN.md §2.8 + Rev 2).
 *
 * Merge into the website's functions/index.js:
 *     Object.assign(exports, require('./app'));
 * Needs firebase-functions >= 6 and firebase-admin >= 12 (named-DB support).
 * Secret: firebase functions:secrets:set PASS_SECRET   (any long random string)
 *
 * All functions run in asia-south1 against the named DB `techkriti27`.
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
const crypto = require('node:crypto');

if (!getApps().length) initializeApp();

const REGION = 'asia-south1';
const DATABASE = 'techkriti27';
const db = getFirestore(DATABASE);
const PASS_SECRET = defineSecret('PASS_SECRET');
const GLOBAL_PUSH_COOLDOWN_MS = 10 * 60 * 1000;

const TOPIC_RE = /^(all|day[1-4]|event_[a-z0-9-]{1,60})$/;

// ── helpers ──────────────────────────────────────────────────────────────────
const claims = (req) => (req.auth && req.auth.token) || {};
const isAdmin = (req) => claims(req).admin === true || claims(req).superadmin === true;
const isStaff = (req) => isAdmin(req) || claims(req).volunteer === true;

function requireAdmin(req) {
  if (!isAdmin(req)) throw new HttpsError('permission-denied', 'Organisers only.');
}

function audit(req, action, target) {
  return db.collection('auditLog').add({
    who: claims(req).email || (req.auth && req.auth.uid) || 'system',
    uid: (req.auth && req.auth.uid) || null,
    action,
    target: String(target).slice(0, 200),
    at: FieldValue.serverTimestamp(),
  });
}

function passSig(secret, uid, tkId) {
  return crypto.createHmac('sha256', secret).update(`${uid}|${tkId}`).digest('base64url').slice(0, 16);
}

function pushMessage(topic, title, body, data = {}) {
  return {
    topic,
    notification: { title: String(title).slice(0, 80), body: String(body).slice(0, 240) },
    data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
    android: { priority: 'high', notification: { channelId: 'default' } },
    apns: { payload: { aps: { sound: 'default' } } },
  };
}

// ── sendPush: admin → FCM topic (rate-limited for "all") ─────────────────────
exports.sendPush = onCall({ region: REGION }, async (req) => {
  requireAdmin(req);
  const { topic, title, body, announcementId } = req.data || {};
  if (!TOPIC_RE.test(topic || '')) throw new HttpsError('invalid-argument', 'Unknown topic.');
  if (!title || !body) throw new HttpsError('invalid-argument', 'Title and body are required.');

  if (topic === 'all') {
    const ref = db.doc('config/pushRate');
    await db.runTransaction(async (tx) => {
      const last = (await tx.get(ref)).get('lastGlobalAt');
      if (last && Date.now() - last.toMillis() < GLOBAL_PUSH_COOLDOWN_MS) {
        throw new HttpsError('resource-exhausted', 'Only one push to everyone per 10 minutes.');
      }
      tx.set(ref, { lastGlobalAt: FieldValue.serverTimestamp() }, { merge: true });
    });
  }

  const id = await getMessaging().send(pushMessage(topic, title, body, { url: '/', announcementId: announcementId || '' }));
  await audit(req, `push → ${topic}`, title);
  return { id };
});

// ── setRole: superadmin grants/revokes admin / volunteer ────────────────────
exports.setRole = onCall({ region: REGION }, async (req) => {
  if (claims(req).superadmin !== true) throw new HttpsError('permission-denied', 'Superadmin only.');
  const { email, role } = req.data || {};
  if (!email || ![null, 'admin', 'volunteer'].includes(role ?? null)) throw new HttpsError('invalid-argument', 'email + role (admin | volunteer | null).');
  const user = await getAuth().getUserByEmail(String(email).toLowerCase());
  const next = { ...(user.customClaims || {}) };
  delete next.admin;
  delete next.volunteer;
  if (role) next[role] = true;
  await getAuth().setCustomUserClaims(user.uid, next);
  await audit(req, `role → ${role || 'none'}`, email);
  return { uid: user.uid, role: role || null };
});

// ── issuePassToken: signed QR payload for a verified pass ───────────────────
exports.issuePassToken = onCall({ region: REGION, secrets: [PASS_SECRET] }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  const uid = req.auth.uid;
  const [user, payment] = await Promise.all([db.doc(`users/${uid}`).get(), db.doc(`payments/${uid}`).get()]);
  if (!user.exists) throw new HttpsError('failed-precondition', 'No Techkriti profile.');
  const tkId = user.get('tkId');
  const verified = payment.exists && payment.get('status') === 'verified';
  return { qr: `TK27|${tkId}|${uid}|${passSig(PASS_SECRET.value(), uid, tkId)}`, verified };
});

// ── checkinScan: server-verified scan (online path; offline scans are queued writes) ──
exports.checkinScan = onCall({ region: REGION, secrets: [PASS_SECRET] }, async (req) => {
  if (!isStaff(req)) throw new HttpsError('permission-denied', 'Staff only.');
  const { qr, gate } = req.data || {};
  const [prefix, tkId, uid, sig] = String(qr || '').split('|');
  if (prefix !== 'TK27' || !tkId || !uid) throw new HttpsError('invalid-argument', 'Not a Techkriti pass.');
  const expected = passSig(PASS_SECRET.value(), uid, tkId);
  const sigOk = typeof sig === 'string' && sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  const pass = (await db.doc(`passIndex/${tkId}`).get()).data() || null;
  const day = new Date().toISOString().slice(0, 10);
  const ref = db.doc(`checkins/${tkId}_${gate}_${day}`);
  const duplicate = (await ref.get()).exists;
  if (!duplicate && pass && pass.verified && sigOk) {
    await ref.create({ tkId, uid, gate, day, by: req.auth.uid, at: FieldValue.serverTimestamp() });
  }
  return { sigOk, duplicate, pass };
});

// ── syncPassIndex: derived, staff-readable pass status ──────────────────────
async function writePassIndex(uid) {
  const [user, payment] = await Promise.all([db.doc(`users/${uid}`).get(), db.doc(`payments/${uid}`).get()]);
  if (!user.exists || !user.get('tkId')) return;
  await db.doc(`passIndex/${user.get('tkId')}`).set({
    uid,
    tkId: user.get('tkId'),
    name: user.get('name') || '',
    verified: payment.exists && payment.get('status') === 'verified',
  });
}
exports.passIndexOnPayment = onDocumentWritten({ document: 'payments/{uid}', database: DATABASE, region: REGION }, (e) =>
  writePassIndex(e.params.uid),
);
exports.passIndexOnUser = onDocumentWritten({ document: 'users/{uid}', database: DATABASE, region: REGION }, (e) =>
  writePassIndex(e.params.uid),
);

// ── onScheduleChange: push only the people affected by a delay/venue change ─
const STATUS_TEXT = {
  delayed: (s) => `Delayed by ${s.delayMin || 0} min.`,
  venue_changed: () => 'Venue changed. Check the app for the new venue.',
  cancelled: () => 'Cancelled.',
  live: () => 'Starting now!',
};
exports.onScheduleChange = onDocumentWritten({ document: 'schedule/_live', database: DATABASE, region: REGION }, async (e) => {
  const before = (e.data.before.exists && e.data.before.get('slots')) || {};
  const after = (e.data.after.exists && e.data.after.get('slots')) || {};
  const sends = [];
  for (const [slotId, s] of Object.entries(after)) {
    const prev = before[slotId];
    const changed = !prev || prev.status !== s.status || prev.delayMin !== s.delayMin || prev.newVenueId !== s.newVenueId;
    if (!changed || !STATUS_TEXT[s.status]) continue;
    const topic = s.eventKey ? `event_${s.eventKey}` : s.day ? `day${s.day}` : null;
    if (!topic || !TOPIC_RE.test(topic)) continue;
    sends.push(getMessaging().send(pushMessage(topic, s.title || 'Schedule update', STATUS_TEXT[s.status](s), { url: '/schedule', slotId })));
  }
  await Promise.allSettled(sends);
});

// ── onFcmTokenWrite: keep topic subscriptions in sync with fcmTokens/{token} ─
exports.onFcmTokenWrite = onDocumentWritten({ document: 'fcmTokens/{token}', database: DATABASE, region: REGION }, async (e) => {
  const token = e.params.token;
  const before = new Set((e.data.before.exists && e.data.before.get('topics')) || []);
  const after = new Set((e.data.after.exists && e.data.after.get('topics')) || []);
  const add = [...after].filter((t) => !before.has(t) && TOPIC_RE.test(t));
  const remove = [...before].filter((t) => !after.has(t) && TOPIC_RE.test(t));
  const m = getMessaging();
  await Promise.allSettled([...add.map((t) => m.subscribeToTopic([token], t)), ...remove.map((t) => m.unsubscribeFromTopic([token], t))]);
});
