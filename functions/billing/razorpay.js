"use strict";

// Razorpay subscriptions for the web app.
// Docs: https://razorpay.com/docs/api/payments/subscriptions/
//       https://razorpay.com/docs/webhooks/validate-test/

const crypto = require("crypto");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const {
  PLAN,
  RAZORPAY_ENTITLED,
  toMillis,
  writeSource,
  newerOrSameSubscription,
  getEntitlement
} = require("./entitlements");

const API_BASE = "https://api.razorpay.com/v1";
const MONTHLY_CYCLES = 120; // Razorpay needs a total cycle count; 10 years of monthly renewals.

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function requireCredentials(credentials) {
  if (!credentials?.keyId || !credentials?.keySecret) {
    throw new Error("Razorpay is not configured on the server.");
  }
  return credentials;
}

async function razorpayRequest(credentials, method, path, body) {
  const { keyId, keySecret } = requireCredentials(credentials);
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error?.description || `Razorpay request failed with status ${response.status}.`);
    error.razorpayStatus = response.status;
    throw error;
  }
  return data;
}

function hmacHex(secret, payload) {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

function safeEqual(expected, received) {
  const a = Buffer.from(String(expected || ""), "utf8");
  const b = Buffer.from(String(received || ""), "utf8");
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Signature Razorpay Checkout returns after a subscription payment: HMAC(payment_id|subscription_id). */
function verifyCheckoutSignature({ paymentId, subscriptionId, signature }, keySecret) {
  if (!keySecret) return false;
  return safeEqual(hmacHex(keySecret, `${paymentId}|${subscriptionId}`), signature);
}

/** X-Razorpay-Signature on webhooks: HMAC of the exact raw request body with the webhook secret. */
function verifyWebhookSignature(rawBody, signature, webhookSecret) {
  if (!webhookSecret || !rawBody) return false;
  return safeEqual(hmacHex(webhookSecret, rawBody), signature);
}

function subscriptionRecord(subscription) {
  return {
    subscriptionId: subscription.id,
    planId: subscription.plan_id || null,
    status: subscription.status,
    currentPeriodEnd: subscription.current_end ? Timestamp.fromMillis(subscription.current_end * 1000) : null,
    chargeAt: subscription.charge_at ? Timestamp.fromMillis(subscription.charge_at * 1000) : null,
    paidCount: subscription.paid_count ?? null,
    shortUrl: subscription.short_url || null,
    syncedAt: FieldValue.serverTimestamp()
  };
}

function subscriptionMapRef(subscriptionId) {
  return getFirestore().collection("orbitRazorpaySubscriptions").doc(subscriptionId);
}

/**
 * Re-reads a subscription from Razorpay and stores its current state on the owner's entitlement.
 * The owner comes from notes.firebaseUid, which only this server sets when it creates the subscription.
 */
async function syncSubscription(credentials, subscriptionId, expectedUid = null) {
  const subscription = await razorpayRequest(credentials, "GET", `/subscriptions/${encodeURIComponent(subscriptionId)}`);
  const uid = subscription?.notes?.firebaseUid;
  if (!uid) throw httpError(422, "This subscription was not created by OrbitLearn.");
  if (expectedUid && uid !== expectedUid) throw httpError(403, "This subscription belongs to a different account.");

  const mapRef = subscriptionMapRef(subscription.id);
  const mapped = await mapRef.get();
  if (mapped.exists && mapped.data().uid !== uid) throw httpError(403, "This subscription belongs to a different account.");
  if (!mapped.exists) await mapRef.set({ uid, createdAt: FieldValue.serverTimestamp() });

  const record = subscriptionRecord(subscription);
  const result = await writeSource(
    uid,
    "razorpay",
    record,
    newerOrSameSubscription("subscriptionId", subscription.id, toMillis(record.currentPeriodEnd), RAZORPAY_ENTITLED)
  );
  return { uid, subscription, ...result };
}

/**
 * Starts checkout: returns a subscription for Razorpay Checkout to collect the first payment and the
 * recurring mandate. Reuses a subscription the student opened but did not pay for yet.
 */
async function createSubscription(credentials, planId, user) {
  if (!planId) throw new Error("RAZORPAY_PLAN_ID is not configured on the server.");
  const entitlement = await getEntitlement(user.uid);
  if (entitlement.paidActive) {
    throw httpError(409, `OrbitLearn Pro is already active until ${new Date(entitlement.proActiveUntil).toLocaleDateString("en-IN")}.`);
  }

  const existingId = (await getFirestore().collection("orbitBillingEntitlements").doc(user.uid).get()).data()?.razorpay?.subscriptionId;
  if (existingId) {
    const { subscription } = await syncSubscription(credentials, existingId, user.uid);
    if (subscription.status === "created" && subscription.plan_id === planId) {
      return { subscriptionId: subscription.id, reused: true };
    }
  }

  const subscription = await razorpayRequest(credentials, "POST", "/subscriptions", {
    plan_id: planId,
    total_count: MONTHLY_CYCLES,
    quantity: 1,
    customer_notify: 1,
    notes: { firebaseUid: user.uid, productKey: PLAN.key }
  });
  await subscriptionMapRef(subscription.id).set({ uid: user.uid, createdAt: FieldValue.serverTimestamp() });
  // A brand-new subscription replaces whatever older, no-longer-paid one is on file.
  await writeSource(user.uid, "razorpay", { ...subscriptionRecord(subscription), cancelAtPeriodEnd: false });
  return { subscriptionId: subscription.id, reused: false };
}

/** Called by the app after Razorpay Checkout succeeds; the signature proves the payment came from Razorpay. */
async function verifyCheckout(credentials, user, body) {
  const paymentId = String(body?.razorpay_payment_id || "");
  const subscriptionId = String(body?.razorpay_subscription_id || "");
  const signature = String(body?.razorpay_signature || "");
  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId) || !/^sub_[A-Za-z0-9]+$/.test(subscriptionId) || !/^[a-f0-9]{64}$/i.test(signature)) {
    throw httpError(400, "Invalid Razorpay payment details.");
  }
  if (!verifyCheckoutSignature({ paymentId, subscriptionId, signature }, requireCredentials(credentials).keySecret)) {
    throw httpError(400, "Payment signature could not be verified.");
  }
  const { entitlement } = await syncSubscription(credentials, subscriptionId, user.uid);
  return entitlement;
}

/** Cancels at the end of the current paid month, so the student keeps Pro for what they paid for. */
async function cancelAtPeriodEnd(credentials, user) {
  const subscriptionId = (await getFirestore().collection("orbitBillingEntitlements").doc(user.uid).get()).data()?.razorpay?.subscriptionId;
  if (!subscriptionId) throw httpError(404, "No web subscription found for this account.");
  await razorpayRequest(credentials, "POST", `/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, { cancel_at_cycle_end: 1 });
  await syncSubscription(credentials, subscriptionId, user.uid);
  const { entitlement } = await writeSource(user.uid, "razorpay", { cancelAtPeriodEnd: true },
    existing => existing?.subscriptionId === subscriptionId);
  return entitlement;
}

/** Handles a verified webhook event: any subscription event re-syncs that subscription from Razorpay. */
async function handleWebhookEvent(credentials, event) {
  const subscriptionId = event?.payload?.subscription?.entity?.id;
  if (!subscriptionId || !String(event?.event || "").startsWith("subscription.")) return { ignored: true };
  const { uid, entitlement } = await syncSubscription(credentials, subscriptionId);
  return { uid, active: entitlement.active };
}

module.exports = {
  verifyCheckoutSignature,
  verifyWebhookSignature,
  syncSubscription,
  createSubscription,
  verifyCheckout,
  cancelAtPeriodEnd,
  handleWebhookEvent
};
