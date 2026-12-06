"use strict";

// Billing tests against the Firebase Auth + Firestore emulators. Razorpay and Google Play are faked.
// Run from functions/: npm test   (needs Java for the Firestore emulator)

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const PROJECT = process.env.GCLOUD_PROJECT;
assert.ok(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST && PROJECT,
  "Run through `npm test` so the Firebase emulators are started.");

process.env.RAZORPAY_KEY_ID = "rzp_test_orbit";
process.env.RAZORPAY_KEY_SECRET = "test_key_secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret";
process.env.RAZORPAY_PLAN_ID = "plan_OrbitMonthly";

const functions = require("../index.js");
const entitlements = require("../billing/entitlements");
const play = require("../billing/play");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");

const DAY = entitlements.DAY_MS;
const realFetch = global.fetch;
const FIRESTORE = `http://${process.env.FIRESTORE_EMULATOR_HOST}`;
const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`;
const WEB_ORIGIN = "https://orbitlearn.in";

// ---------- fake Razorpay API ----------
const razorpaySubs = new Map();
let razorpayCounter = 0;
const expectedAuth = `Basic ${Buffer.from("rzp_test_orbit:test_key_secret").toString("base64")}`;
global.fetch = async (url, options = {}) => {
  if (!String(url).startsWith("https://api.razorpay.com/")) return realFetch(url, options);
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  if (options.headers?.Authorization !== expectedAuth) return reply(401, { error: { description: "Authentication failed" } });
  const path = new URL(url).pathname.replace("/v1", "");
  const body = options.body ? JSON.parse(options.body) : {};
  if (options.method === "POST" && path === "/subscriptions") {
    const sub = { id: `sub_Test${++razorpayCounter}`, plan_id: body.plan_id, status: "created", notes: body.notes, current_end: null, paid_count: 0 };
    razorpaySubs.set(sub.id, sub);
    return reply(200, sub);
  }
  let match = path.match(/^\/subscriptions\/([^/]+)$/);
  if (options.method === "GET" && match) {
    return razorpaySubs.has(match[1]) ? reply(200, razorpaySubs.get(match[1])) : reply(400, { error: { description: "The id provided does not exist" } });
  }
  match = path.match(/^\/subscriptions\/([^/]+)\/cancel$/);
  if (options.method === "POST" && match) {
    const sub = razorpaySubs.get(match[1]);
    if (!body.cancel_at_cycle_end) sub.status = "cancelled";
    sub.has_scheduled_changes = true;
    return reply(200, sub);
  }
  return reply(404, { error: { description: "unknown fake route" } });
};
function chargeRazorpay(id, periodEndMs, status = "active") {
  Object.assign(razorpaySubs.get(id), { status, current_end: Math.floor(periodEndMs / 1000), paid_count: 1 });
}

// ---------- fake Google Play API ----------
const playPurchases = new Map();
const acknowledged = [];
play.setRequesterForTests(async ({ method, url }) => {
  const token = decodeURIComponent(url.split("/tokens/")[1].replace(/:acknowledge$/, ""));
  if (method === "POST") { acknowledged.push(token); playPurchases.get(token).acknowledgementState = "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED"; return {}; }
  const purchase = playPurchases.get(token);
  if (!purchase) { const e = new Error("Not found"); e.status = 404; throw e; }
  return structuredClone(purchase);
});
function playPurchase(token, uid, { state = "SUBSCRIPTION_STATE_ACTIVE", expiryMs = Date.now() + 30 * DAY, productId = "orbit_pro_monthly", linkedPurchaseToken } = {}) {
  playPurchases.set(token, {
    subscriptionState: state,
    acknowledgementState: "ACKNOWLEDGEMENT_STATE_PENDING",
    linkedPurchaseToken,
    externalAccountIdentifiers: { obfuscatedExternalAccountId: play.playAccountIdFor(uid) },
    lineItems: [{ productId, expiryTime: new Date(expiryMs).toISOString(), autoRenewingPlan: { autoRenewEnabled: state === "SUBSCRIPTION_STATE_ACTIVE" } }]
  });
}

// ---------- helpers ----------
async function newUser(label) {
  const email = `${label}-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const response = await realFetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "password123", returnSecureToken: true })
  });
  const data = await response.json();
  return { uid: data.localId, idToken: data.idToken, email };
}

function call(handler, { method = "GET", path = "/", user, origin = WEB_ORIGIN, body, rawBody, headers = {} }) {
  const allHeaders = { ...headers };
  if (origin) allHeaders.origin = origin;
  if (user) allHeaders.authorization = `Bearer ${user.idToken}`;
  const lower = Object.fromEntries(Object.entries(allHeaders).map(([k, v]) => [k.toLowerCase(), v]));
  const req = {
    method, url: path, body: body ?? {}, rawBody: rawBody ?? Buffer.from(JSON.stringify(body ?? {})),
    headers: lower, get: name => lower[name.toLowerCase()]
  };
  return new Promise(resolve => {
    const res = {
      statusCode: 200, headersSent: {},
      status(code) { this.statusCode = code; return this; },
      set(key, value) { this.headersSent[key] = value; return this; },
      setHeader(key, value) { this.headersSent[key] = value; },
      getHeader(key) { return this.headersSent[key]; },
      json(payload) { resolve({ status: this.statusCode, body: payload }); return this; },
      send(payload) { resolve({ status: this.statusCode, body: payload }); return this; },
      end(payload) { resolve({ status: this.statusCode, body: payload }); return this; },
      on() { return this; }
    };
    Promise.resolve(handler(req, res)).catch(error => resolve({ status: 599, body: String(error) }));
  });
}
const billing = opts => call(functions.orbitBilling, opts);

function signedWebhook(eventId, event, secret = "test_webhook_secret") {
  const rawBody = Buffer.from(JSON.stringify(event));
  const signature = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return call(functions.orbitRazorpayWebhook, {
    method: "POST", origin: null, rawBody, body: event,
    headers: { "x-razorpay-signature": signature, "x-razorpay-event-id": eventId }
  });
}
function subscriptionEvent(name, subscriptionId) {
  return { event: `subscription.${name}`, payload: { subscription: { entity: { id: subscriptionId } } } };
}
function checkoutSignature(paymentId, subscriptionId) {
  return crypto.createHmac("sha256", "test_key_secret").update(`${paymentId}|${subscriptionId}`).digest("hex");
}
const near = (iso, ms, slack = 5000) => Math.abs(Date.parse(iso) - ms) < slack;

test.before(async () => {
  await realFetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
});

// ---------- pure entitlement logic ----------
test("summarize: each source grants Pro only while paid or in trial", () => {
  const now = Date.now();
  const at = ms => Timestamp.fromMillis(ms);
  const s = data => entitlements.summarize(data, now);
  assert.equal(s(null).active, false);
  assert.equal(s({ trial: { startedAt: at(now - DAY), endsAt: at(now + DAY) } }).source, "trial");
  assert.equal(s({ trial: { startedAt: at(now - 4 * DAY), endsAt: at(now - DAY) } }).active, false);
  assert.equal(s({ razorpay: { status: "active", currentPeriodEnd: at(now + DAY) } }).source, "razorpay");
  assert.equal(s({ razorpay: { status: "cancelled", currentPeriodEnd: at(now + DAY) } }).active, true, "cancelled keeps the paid month");
  assert.equal(s({ razorpay: { status: "halted", currentPeriodEnd: at(now + DAY) } }).active, false, "halted = renewal failed");
  assert.equal(s({ razorpay: { status: "created", currentPeriodEnd: null } }).active, false, "unpaid checkout");
  assert.equal(s({ play: { status: "SUBSCRIPTION_STATE_CANCELED", currentPeriodEnd: at(now + DAY) } }).source, "play");
  assert.equal(s({ play: { status: "SUBSCRIPTION_STATE_ON_HOLD", currentPeriodEnd: at(now + DAY) } }).active, false);
  assert.equal(s({ play: { status: "SUBSCRIPTION_STATE_EXPIRED", currentPeriodEnd: at(now - DAY) } }).active, false);
  const both = s({ trial: { startedAt: at(now), endsAt: at(now + 3 * DAY) }, razorpay: { status: "active", currentPeriodEnd: at(now + 30 * DAY) } });
  assert.equal(both.source, "razorpay");
  assert.ok(near(both.proActiveUntil, now + 30 * DAY));
});

// ---------- HTTP basics ----------
test("billing routes require sign-in and an allowed origin", async () => {
  const user = await newUser("basics");
  assert.equal((await billing({ path: "/entitlement" })).status, 401);
  assert.equal((await billing({ path: "/entitlement", user: { idToken: "not-a-token" } })).status, 401);
  assert.equal((await billing({ path: "/entitlement", user, origin: "https://evil.example" })).status, 403);
  const fresh = await billing({ path: "/entitlement", user });
  assert.equal(fresh.status, 200);
  assert.equal(fresh.body.active, false);
  assert.equal(fresh.body.plan.amountPaise, 7500);
  assert.equal(fresh.body.playAccountId, play.playAccountIdFor(user.uid));
  // Android WebView (Origin: null) may read status but not start web checkout.
  assert.equal((await billing({ path: "/entitlement", user, origin: "null" })).status, 200);
  assert.equal((await billing({ method: "POST", path: "/razorpay/subscription", user, origin: "null" })).status, 403);
  assert.equal((await billing({ method: "POST", path: "/nope", user })).status, 404);
});

// ---------- Launch Pass ----------
test("Launch Pass is granted once per account, and the waitlist bonus once", async () => {
  const user = await newUser("trial");
  assert.equal((await billing({ method: "POST", path: "/trial/waitlist-bonus", user })).status, 409, "no bonus before a trial");

  const first = await billing({ method: "POST", path: "/trial", user });
  assert.equal(first.status, 200);
  assert.equal(first.body.started, true);
  assert.equal(first.body.source, "trial");
  assert.ok(near(first.body.trial.endsAt, Date.now() + 3 * DAY));

  const again = await billing({ method: "POST", path: "/trial", user });
  assert.equal(again.body.started, false);
  assert.equal(again.body.trial.endsAt, first.body.trial.endsAt, "a second call cannot restart the pass");

  const bonus = await billing({ method: "POST", path: "/trial/waitlist-bonus", user, origin: "null" });
  assert.equal(bonus.body.granted, true);
  assert.ok(near(bonus.body.trial.endsAt, Date.parse(first.body.trial.endsAt) + 2 * DAY));
  const bonusAgain = await billing({ method: "POST", path: "/trial/waitlist-bonus", user });
  assert.equal(bonusAgain.body.granted, false);
  assert.equal(bonusAgain.body.trial.endsAt, bonus.body.trial.endsAt);
});

// ---------- Razorpay ----------
test("Razorpay checkout: create, verify signature, then block a second subscription", async () => {
  const user = await newUser("razorpay");
  const created = await billing({ method: "POST", path: "/razorpay/subscription", user });
  assert.equal(created.status, 200);
  assert.match(created.body.subscriptionId, /^sub_/);
  assert.equal(created.body.keyId, "rzp_test_orbit");
  assert.equal(JSON.stringify(created.body).includes("test_key_secret"), false, "key secret never sent to the app");
  assert.equal(razorpaySubs.get(created.body.subscriptionId).notes.firebaseUid, user.uid);

  const reused = await billing({ method: "POST", path: "/razorpay/subscription", user });
  assert.equal(reused.body.subscriptionId, created.body.subscriptionId, "unpaid subscription is reused");
  assert.equal(reused.body.reused, true);

  const subId = created.body.subscriptionId;
  const periodEnd = Date.now() + 30 * DAY;
  chargeRazorpay(subId, periodEnd);

  const forged = await billing({ method: "POST", path: "/razorpay/verify", user,
    body: { razorpay_payment_id: "pay_Fake1", razorpay_subscription_id: subId, razorpay_signature: "0".repeat(64) } });
  assert.equal(forged.status, 400, "forged signature rejected");

  const verified = await billing({ method: "POST", path: "/razorpay/verify", user,
    body: { razorpay_payment_id: "pay_Real1", razorpay_subscription_id: subId, razorpay_signature: checkoutSignature("pay_Real1", subId) } });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.active, true);
  assert.equal(verified.body.source, "razorpay");
  assert.ok(near(verified.body.proActiveUntil, periodEnd));

  const second = await billing({ method: "POST", path: "/razorpay/subscription", user });
  assert.equal(second.status, 409, "no second subscription while one is paid");

  const intruder = await newUser("intruder");
  const stolen = await billing({ method: "POST", path: "/razorpay/verify", user: intruder,
    body: { razorpay_payment_id: "pay_Real1", razorpay_subscription_id: subId, razorpay_signature: checkoutSignature("pay_Real1", subId) } });
  assert.equal(stolen.status, 403, "someone else's valid payment cannot unlock another account");
  assert.equal((await billing({ path: "/entitlement", user: intruder })).body.active, false);

  const cancelled = await billing({ method: "POST", path: "/razorpay/cancel", user });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.active, true, "keeps Pro until the end of the paid month");
  assert.equal(cancelled.body.subscription.cancelAtPeriodEnd, true);
});

test("Razorpay webhook: signature checked, events re-synced once, stale events ignored", async () => {
  const user = await newUser("webhook");
  const { body: { subscriptionId: subA } } = await billing({ method: "POST", path: "/razorpay/subscription", user });
  chargeRazorpay(subA, Date.now() + 30 * DAY);

  const badSig = await signedWebhook("evt_bad", subscriptionEvent("charged", subA), "wrong_secret");
  assert.equal(badSig.status, 400);
  assert.equal((await billing({ path: "/entitlement", user })).body.active, false);

  const ok = await signedWebhook("evt_1", subscriptionEvent("charged", subA));
  assert.equal(ok.status, 200);
  assert.equal((await billing({ path: "/entitlement", user })).body.source, "razorpay");

  // Renewal fails: Razorpay halts the subscription after retries.
  chargeRazorpay(subA, Date.now() - DAY, "halted");
  const replay = await signedWebhook("evt_1", subscriptionEvent("charged", subA));
  assert.equal(replay.body.duplicate, true, "same event id is processed once");
  assert.equal((await billing({ path: "/entitlement", user })).body.active, true, "duplicate did not re-sync");
  await signedWebhook("evt_2", subscriptionEvent("halted", subA));
  const halted = (await billing({ path: "/entitlement", user })).body;
  assert.equal(halted.active, false);
  assert.equal(halted.subscription.status, "halted");

  // Student subscribes again (subscription B); a late event about A must not overwrite B.
  const { body: { subscriptionId: subB } } = await billing({ method: "POST", path: "/razorpay/subscription", user });
  assert.notEqual(subB, subA);
  chargeRazorpay(subB, Date.now() + 30 * DAY);
  await signedWebhook("evt_3", subscriptionEvent("activated", subB));
  razorpaySubs.get(subA).status = "expired";
  await signedWebhook("evt_4", subscriptionEvent("expired", subA));
  const now = (await billing({ path: "/entitlement", user })).body;
  assert.equal(now.active, true);
  assert.equal(now.subscription.status, "active");

  const ignored = await signedWebhook("evt_5", { event: "payment.captured", payload: { payment: { entity: { id: "pay_x" } } } });
  assert.equal(ignored.status, 200);
});

// ---------- Google Play ----------
test("Play: purchase must belong to the account; RTDN keeps status in sync", async () => {
  const user = await newUser("play");
  const other = await newUser("play-other");

  playPurchase("tok-wrong-account", other.uid);
  const wrongAccount = await billing({ method: "POST", path: "/play/verify", user, origin: "null",
    body: { purchaseToken: "tok-wrong-account", productId: "orbit_pro_monthly" } });
  assert.equal(wrongAccount.status, 403);

  playPurchase("tok-wrong-product", user.uid, { productId: "some_other_sku" });
  assert.equal((await billing({ method: "POST", path: "/play/verify", user, origin: "null",
    body: { purchaseToken: "tok-wrong-product", productId: "orbit_pro_monthly" } })).status, 400);

  const expiry = Date.now() + 30 * DAY;
  playPurchase("tok-1", user.uid, { expiryMs: expiry });
  const verified = await billing({ method: "POST", path: "/play/verify", user, origin: "null",
    body: { purchaseToken: "tok-1", productId: "orbit_pro_monthly" } });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.source, "play");
  assert.ok(near(verified.body.proActiveUntil, expiry));
  assert.deepEqual(acknowledged, ["tok-1"], "purchase acknowledged so Google does not refund it");

  const replayByOther = await billing({ method: "POST", path: "/play/verify", user: other, origin: "null",
    body: { purchaseToken: "tok-1", productId: "orbit_pro_monthly" } });
  assert.equal(replayByOther.status, 403, "a token cannot unlock a second account");

  // Student cancels in Play: keeps Pro until expiry.
  Object.assign(playPurchases.get("tok-1"), { subscriptionState: "SUBSCRIPTION_STATE_CANCELED" });
  await entitlements.processEventOnce("play_msg_1", () => play.handleNotification({
    packageName: play.PACKAGE_NAME, subscriptionNotification: { notificationType: 3, purchaseToken: "tok-1", subscriptionId: "orbit_pro_monthly" } }));
  let status = (await billing({ path: "/entitlement", user })).body;
  assert.equal(status.active, true);
  assert.equal(status.subscription.cancelAtPeriodEnd, true);

  // Period ends.
  playPurchases.get("tok-1").subscriptionState = "SUBSCRIPTION_STATE_EXPIRED";
  playPurchases.get("tok-1").lineItems[0].expiryTime = new Date(Date.now() - 1000).toISOString();
  await play.handleNotification({ subscriptionNotification: { notificationType: 13, purchaseToken: "tok-1" } });
  assert.equal((await billing({ path: "/entitlement", user })).body.active, false);

  // Resubscribes: Google issues a new token linked to the old one; the notification alone finds the owner.
  playPurchase("tok-2", user.uid, { linkedPurchaseToken: "tok-1" });
  const linked = await play.handleNotification({ subscriptionNotification: { notificationType: 4, purchaseToken: "tok-2" } });
  assert.equal(linked.uid, user.uid);
  assert.equal((await billing({ path: "/entitlement", user })).body.source, "play");

  playPurchase("tok-unknown", user.uid);
  assert.equal((await play.handleNotification({ subscriptionNotification: { purchaseToken: "tok-unknown" } })).ignored, "unknown purchase",
    "a purchase nobody has verified yet is left for the app's verify call");
  assert.equal((await play.handleNotification({ testNotification: { version: "1.0" } })).test, true);
});

// ---------- Firestore rules ----------
async function firestoreGet(path, idToken) {
  const response = await realFetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`,
    { headers: idToken ? { Authorization: `Bearer ${idToken}` } : {} });
  return response.status;
}
async function firestoreWrite(path, idToken) {
  const response = await realFetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { proActiveUntil: { timestampValue: "2099-01-01T00:00:00Z" } } })
  });
  return response.status;
}

test("Firestore rules: students read only their own Pro status and can never write billing data", async () => {
  const owner = await newUser("rules-owner");
  const other = await newUser("rules-other");
  await billing({ method: "POST", path: "/trial", user: owner });
  await getFirestore().collection("orbitBillingEvents").doc("rules_evt").set({ x: 1 });

  assert.equal(await firestoreGet(`orbitBillingEntitlements/${owner.uid}`, owner.idToken), 200);
  assert.equal(await firestoreGet(`orbitBillingEntitlements/${owner.uid}`, other.idToken), 403);
  assert.equal(await firestoreGet(`orbitBillingEntitlements/${owner.uid}`, null), 403);
  assert.equal(await firestoreWrite(`orbitBillingEntitlements/${owner.uid}`, owner.idToken), 403, "cannot grant yourself Pro");
  assert.equal(await firestoreWrite(`orbitBillingEntitlements/${other.uid}`, other.idToken), 403);
  assert.equal(await firestoreGet("orbitBillingEvents/rules_evt", owner.idToken), 403);
  assert.equal(await firestoreWrite("orbitPlayPurchases/abc", owner.idToken), 403);
  assert.equal(await firestoreWrite("somethingElse/doc", owner.idToken), 403, "everything else closed by default");
});
