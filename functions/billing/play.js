"use strict";

// Google Play Billing subscriptions for the Android app.
// Docs: https://developer.android.com/google/play/billing/security#verify
//       https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2
//       https://developer.android.com/google/play/billing/rtdn-reference

const crypto = require("crypto");
const { GoogleAuth } = require("google-auth-library");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { PLAY_ENTITLED, toMillis, writeSource, newerOrSameSubscription } = require("./entitlements");

const PACKAGE_NAME = "com.orbitlearn.education";
const SUBSCRIPTION_PRODUCT_ID = "orbit_pro_monthly";
const API_BASE = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications";

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

let auth = null;
// Uses the Cloud Functions service account, which must be invited in Play Console with
// "View financial data" and "Manage orders and subscriptions" permissions.
async function defaultRequester({ method, url, data }) {
  auth = auth || new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/androidpublisher"] });
  const client = await auth.getClient();
  const response = await client.request({ method, url, data });
  return response.data;
}
let requester = defaultRequester;
/** Tests replace the Google API call with a stub. */
function setRequesterForTests(fn) { requester = fn || defaultRequester; }

function sha256Hex(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

/**
 * The app passes this as BillingFlowParams.setObfuscatedAccountId when it starts a purchase, which
 * binds the Play purchase to the Firebase account without sending the raw uid to Google.
 */
function playAccountIdFor(uid) {
  return sha256Hex(`orbitlearn:${uid}`);
}

function tokenRef(purchaseToken) {
  return getFirestore().collection("orbitPlayPurchases").doc(sha256Hex(purchaseToken));
}

async function fetchPurchase(purchaseToken) {
  return requester({
    method: "GET",
    url: `${API_BASE}/${PACKAGE_NAME}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`
  });
}

async function acknowledge(purchaseToken, productId) {
  await requester({
    method: "POST",
    url: `${API_BASE}/${PACKAGE_NAME}/purchases/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`,
    data: {}
  });
}

function purchaseRecord(purchase, purchaseToken) {
  const lineItem = (purchase.lineItems || []).find(item => item.productId === SUBSCRIPTION_PRODUCT_ID) || {};
  const expiryMs = toMillis(lineItem.expiryTime);
  return {
    purchaseTokenHash: sha256Hex(purchaseToken),
    productId: lineItem.productId || null,
    status: purchase.subscriptionState || "SUBSCRIPTION_STATE_UNSPECIFIED",
    currentPeriodEnd: expiryMs ? Timestamp.fromMillis(expiryMs) : null,
    autoRenewing: Boolean(lineItem.autoRenewingPlan?.autoRenewEnabled),
    cancelAtPeriodEnd: purchase.subscriptionState === "SUBSCRIPTION_STATE_CANCELED",
    testPurchase: Boolean(purchase.testPurchase),
    syncedAt: FieldValue.serverTimestamp()
  };
}

/**
 * Reads the purchase from Google, checks it is our monthly product and belongs to uid, records the
 * token's owner, acknowledges it if needed (Play refunds unacknowledged purchases after 3 days),
 * and updates the entitlement.
 */
async function syncPurchase(uid, purchaseToken, purchase = null) {
  purchase = purchase || await fetchPurchase(purchaseToken);
  const lineItem = (purchase.lineItems || []).find(item => item.productId === SUBSCRIPTION_PRODUCT_ID);
  if (!lineItem) throw httpError(400, "This purchase is not the OrbitLearn Pro monthly subscription.");
  const accountId = purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId;
  if (accountId !== playAccountIdFor(uid)) throw httpError(403, "This purchase belongs to a different account.");

  const ref = tokenRef(purchaseToken);
  await getFirestore().runTransaction(async transaction => {
    const existing = await transaction.get(ref);
    if (existing.exists && existing.data().uid !== uid) throw httpError(403, "This purchase is already linked to another account.");
    if (!existing.exists) {
      transaction.set(ref, {
        uid,
        linkedPurchaseTokenHash: purchase.linkedPurchaseToken ? sha256Hex(purchase.linkedPurchaseToken) : null,
        createdAt: FieldValue.serverTimestamp()
      });
    }
  });

  if (purchase.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING" &&
      ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD"].includes(purchase.subscriptionState)) {
    await acknowledge(purchaseToken, SUBSCRIPTION_PRODUCT_ID);
  }

  const record = purchaseRecord(purchase, purchaseToken);
  const result = await writeSource(
    uid,
    "play",
    record,
    newerOrSameSubscription("purchaseTokenHash", record.purchaseTokenHash, toMillis(record.currentPeriodEnd), PLAY_ENTITLED)
  );
  return { uid, ...result };
}

/** Called by the Android app right after a purchase completes. */
async function verifyPurchase(user, body) {
  const purchaseToken = String(body?.purchaseToken || "");
  const productId = String(body?.productId || "");
  if (!purchaseToken || purchaseToken.length > 4096) throw httpError(400, "Invalid purchase token.");
  if (productId !== SUBSCRIPTION_PRODUCT_ID) throw httpError(400, "Unknown subscription product.");
  const { entitlement } = await syncPurchase(user.uid, purchaseToken);
  return entitlement;
}

/**
 * Real-time developer notification from Pub/Sub. Notifications only say "something changed", so the
 * purchase is always re-read from Google. The owner is found from the stored token, or from the token
 * this purchase replaced (resubscribe or plan change).
 */
async function handleNotification(message) {
  if (message?.testNotification) return { test: true };
  if (message?.packageName && message.packageName !== PACKAGE_NAME) return { ignored: "package" };
  const purchaseToken = message?.subscriptionNotification?.purchaseToken;
  if (!purchaseToken) return { ignored: "not a subscription notification" };

  let owner = await tokenRef(purchaseToken).get();
  let purchase = null;
  if (!owner.exists) {
    purchase = await fetchPurchase(purchaseToken);
    if (purchase.linkedPurchaseToken) owner = await tokenRef(purchase.linkedPurchaseToken).get();
  }
  // Not linked yet: the app's own verify call (which knows the signed-in account) will link it.
  if (!owner.exists) return { ignored: "unknown purchase" };

  const { uid, entitlement } = await syncPurchase(owner.data().uid, purchaseToken, purchase);
  return { uid, active: entitlement.active };
}

module.exports = {
  PACKAGE_NAME,
  SUBSCRIPTION_PRODUCT_ID,
  playAccountIdFor,
  verifyPurchase,
  handleNotification,
  setRequesterForTests
};
