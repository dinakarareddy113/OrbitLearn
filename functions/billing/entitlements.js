"use strict";

// One place that decides whether a student has OrbitLearn Pro.
//
// orbitBillingEntitlements/{uid} holds one entry per source:
//   trial:    { startedAt, endsAt, bonusGranted }          (server-granted 3-day Launch Pass, once per account)
//   razorpay: { subscriptionId, status, currentPeriodEnd } (web subscription, synced from Razorpay)
//   play:     { purchaseTokenHash, status, currentPeriodEnd } (Android subscription, synced from Google Play)
// and a derived proActiveUntil timestamp that Firestore rules can compare with request.time.
// Only Cloud Functions write this collection (see firestore.rules).

const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");

const DAY_MS = 24 * 60 * 60 * 1000;
const TRIAL_DAYS = 3;
const WAITLIST_BONUS_DAYS = 2;

const PLAN = Object.freeze({
  key: "orbit_pro_monthly",
  amountPaise: 7500, // ₹75.00
  currency: "INR",
  interval: "month",
  label: "OrbitLearn Pro — ₹75/month"
});

// Statuses that pay for the period up to currentPeriodEnd.
// Razorpay: "cancelled" and "completed" keep access until the end of the period already paid for;
// "created"/"authenticated" (not charged yet), "pending"/"halted" (renewal charge failing) and
// "expired" give no access beyond what currentPeriodEnd already covers.
const RAZORPAY_ENTITLED = new Set(["active", "pending", "cancelled", "completed"]);
// Google Play: a canceled subscription stays usable until its expiry time.
const PLAY_ENTITLED = new Set([
  "SUBSCRIPTION_STATE_ACTIVE",
  "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
  "SUBSCRIPTION_STATE_CANCELED"
]);

function toMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string") return Date.parse(value) || 0;
  return Number(value) || 0;
}

function iso(ms) {
  return ms ? new Date(ms).toISOString() : null;
}

function paidUntil(source, entitledStatuses) {
  if (!source || !entitledStatuses.has(source.status)) return 0;
  return toMillis(source.currentPeriodEnd);
}

/** Works out Pro access from an entitlement document. Pure: safe to unit test. */
function summarize(data, now = Date.now()) {
  const trialEnd = toMillis(data?.trial?.endsAt);
  const razorpayEnd = paidUntil(data?.razorpay, RAZORPAY_ENTITLED);
  const playEnd = paidUntil(data?.play, PLAY_ENTITLED);
  const paidEnd = Math.max(razorpayEnd, playEnd);
  const proActiveUntil = Math.max(trialEnd, paidEnd);
  const active = proActiveUntil > now;
  let source = null;
  if (active) source = paidEnd > now ? (razorpayEnd >= playEnd ? "razorpay" : "play") : "trial";

  const subscriptionSource = data?.razorpay && (!data?.play || razorpayEnd >= playEnd) ? "razorpay" : (data?.play ? "play" : null);
  const subscription = subscriptionSource ? {
    provider: subscriptionSource,
    status: data[subscriptionSource].status || null,
    currentPeriodEnd: iso(toMillis(data[subscriptionSource].currentPeriodEnd)),
    cancelAtPeriodEnd: Boolean(data[subscriptionSource].cancelAtPeriodEnd),
    autoRenewing: data[subscriptionSource].autoRenewing ?? null
  } : null;

  return {
    active,
    source,
    proActiveUntil: iso(proActiveUntil),
    paidActive: paidEnd > now,
    trial: {
      granted: Boolean(data?.trial?.startedAt),
      active: trialEnd > now,
      endsAt: iso(trialEnd),
      daysLeft: trialEnd > now ? Math.ceil((trialEnd - now) / DAY_MS) : 0,
      bonusGranted: Boolean(data?.trial?.bonusGranted)
    },
    subscription,
    plan: PLAN
  };
}

function entitlementRef(uid) {
  return getFirestore().collection("orbitBillingEntitlements").doc(uid);
}

async function getEntitlement(uid) {
  const snapshot = await entitlementRef(uid).get();
  return summarize(snapshot.exists ? snapshot.data() : null);
}

function derivedFields(data) {
  const until = toMillis(summarize(data, 0).proActiveUntil);
  return { proActiveUntil: until ? Timestamp.fromMillis(until) : null };
}

/**
 * Writes one source (razorpay or play) and refreshes proActiveUntil, in a transaction.
 * shouldReplace(existingSource) lets the caller refuse a stale update, for example a late webhook
 * for an old subscription arriving after the student already started a new one.
 */
async function writeSource(uid, field, sourceData, shouldReplace = () => true) {
  const ref = entitlementRef(uid);
  return getFirestore().runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.exists ? snapshot.data() : {};
    if (!shouldReplace(current[field] || null)) return { replaced: false, entitlement: summarize(current) };
    const next = { ...current, [field]: { ...(current[field] || {}), ...sourceData } };
    transaction.set(ref, {
      [field]: next[field],
      ...derivedFields(next),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    return { replaced: true, entitlement: summarize(next) };
  });
}

/** Keeps a newer subscription from being overwritten by events about an older one. */
function newerOrSameSubscription(idField, incomingId, incomingPeriodEndMs, entitledStatuses) {
  return existing => {
    if (!existing || !existing[idField] || existing[idField] === incomingId) return true;
    if (!entitledStatuses.has(existing.status)) return true;
    return incomingPeriodEndMs >= toMillis(existing.currentPeriodEnd);
  };
}

/** Starts the 3-day Launch Pass. It is granted once per account; later calls return the same pass. */
async function startTrial(uid, now = Date.now()) {
  const ref = entitlementRef(uid);
  return getFirestore().runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.exists ? snapshot.data() : {};
    if (current.trial?.startedAt) return { started: false, entitlement: summarize(current, now) };
    const trial = {
      startedAt: Timestamp.fromMillis(now),
      endsAt: Timestamp.fromMillis(now + TRIAL_DAYS * DAY_MS),
      bonusGranted: false
    };
    const next = { ...current, trial };
    transaction.set(ref, { trial, ...derivedFields(next), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { started: true, entitlement: summarize(next, now) };
  });
}

/** Adds the one-time +2 day waitlist bonus to a Launch Pass that has already been started. */
async function grantWaitlistBonus(uid, now = Date.now()) {
  const ref = entitlementRef(uid);
  return getFirestore().runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.exists ? snapshot.data() : {};
    if (!current.trial?.startedAt) {
      const error = new Error("Start your free Launch Pass first.");
      error.status = 409;
      throw error;
    }
    if (current.trial.bonusGranted) return { granted: false, entitlement: summarize(current, now) };
    const endsAtMs = Math.max(now, toMillis(current.trial.endsAt)) + WAITLIST_BONUS_DAYS * DAY_MS;
    const trial = { ...current.trial, endsAt: Timestamp.fromMillis(endsAtMs), bonusGranted: true };
    const next = { ...current, trial };
    transaction.set(ref, { trial, ...derivedFields(next), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { granted: true, entitlement: summarize(next, now) };
  });
}

/**
 * Runs handler at most once per provider event id. The handlers re-read the provider's current state,
 * so a retry after a failure is always safe; this only skips events already processed.
 */
async function processEventOnce(eventId, handler) {
  if (!eventId) return handler();
  const ref = getFirestore().collection("orbitBillingEvents").doc(eventId);
  if ((await ref.get()).exists) return { duplicate: true };
  const result = await handler();
  await ref.set({ processedAt: FieldValue.serverTimestamp() });
  return result;
}

module.exports = {
  DAY_MS,
  TRIAL_DAYS,
  WAITLIST_BONUS_DAYS,
  PLAN,
  RAZORPAY_ENTITLED,
  PLAY_ENTITLED,
  toMillis,
  summarize,
  getEntitlement,
  writeSource,
  newerOrSameSubscription,
  startTrial,
  grantWaitlistBonus,
  processEventOnce
};
