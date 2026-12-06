"use strict";

const fs = require("fs");
const path = require("path");
const { initializeApp, getApps } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret, defineString } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const Stripe = require("stripe");

if (!getApps().length) initializeApp({ projectId: "first-project-6f4ed" });

const REGION = "asia-south1";
const PRODUCT_KEY = "orbit_pro_all_packs";
const PLANS = {
  monthly: {
    planKey: "monthly",
    productKey: "orbit_pro_monthly",
    amountPaise: 7500, // ₹75.00 INR
    currency: "inr",
    name: "OrbitLearn Pro — Monthly Pass (₹75/mo)",
    description: "10 Years Solved Board Papers & Q&A + Unlimited AI Blackboard Explanations (Monthly Pass)."
  },
  annual: {
    planKey: "annual",
    productKey: "orbit_pro_annual",
    amountPaise: 69900, // ₹699.00 INR
    currency: "inr",
    name: "OrbitLearn Pro — Annual Pass (₹699/yr)",
    description: "10 Years Solved Board Papers & Q&A + Unlimited AI Blackboard Explanations (Annual Pass — Save over 20%)."
  }
};
const stripeSecretKey = defineSecret("STRIPE_SECRET_KEY");
const stripeWebhookSecret = defineSecret("STRIPE_WEBHOOK_SECRET");
const resendApiKey = defineSecret("RESEND_API_KEY");
const appUrl = defineString("ORBITLEARN_APP_URL", {
  default: "https://orbitlearn.in"
});

const db = getFirestore();
const entitlementCollection = db.collection("orbitBillingEntitlements");
const paymentCollection = db.collection("orbitBillingPayments");
const refundCollection = db.collection("orbitBillingRefunds");

function stripeClient() {
  const secret = stripeSecretKey.value();
  if (!secret) throw new Error("Stripe is not configured on the server.");
  return new Stripe(secret);
}

function allowedOrigins() {
  const origins = [
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://orbitlearn.in",
    "https://www.orbitlearn.in",
    "https://orbitlearn-app.web.app",
    "https://orbitlearn-app.firebaseapp.com",
    "https://first-project-6f4ed.web.app"
  ];
  try {
    origins.push(new URL(appUrl.value()).origin);
  } catch (_) {
    throw new Error("ORBITLEARN_APP_URL must be an absolute web URL.");
  }
  return new Set(origins);
}

function applyCors(req, res) {
  const origin = req.get("origin");
  const path = routePath(req);
  const isAndroidNullOriginEntitlement = origin === "null" && (path === "/entitlement" || req.method === "OPTIONS");
  if (origin && !allowedOrigins().has(origin) && !isAndroidNullOriginEntitlement) {
    res.status(403).json({ error: "This app origin is not allowed." });
    return false;
  }
  if (origin) res.set("Access-Control-Allow-Origin", origin);
  res.set("Vary", "Origin");
  res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Max-Age", "3600");
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return false;
  }
  return true;
}

async function requireUser(req) {
  const match = String(req.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  if (!match) {
    const error = new Error("Sign in before opening checkout.");
    error.status = 401;
    throw error;
  }
  try {
    return await getAuth().verifyIdToken(match[1], true);
  } catch (_) {
    const error = new Error("Your session expired. Sign in again and retry.");
    error.status = 401;
    throw error;
  }
}

function routePath(req) {
  return new URL(req.url, "https://functions.invalid").pathname.replace(/\/+$/, "") || "/";
}

function appReturnUrl(origin, query) {
  return `${origin}/?${query}`;
}

async function grantEntitlement(session) {
  const uid = session.metadata?.firebaseUid;
  if (!uid || session.client_reference_id !== uid) {
    throw new Error("Stripe Checkout Session is missing its Firebase user binding.");
  }
  const validProducts = new Set([PRODUCT_KEY, "orbit_pro_monthly", "orbit_pro_annual"]);
  if (session.payment_status !== "paid" || !validProducts.has(session.metadata?.productKey)) {
    throw new Error("Stripe Checkout Session does not match the OrbitLearn Pro purchase.");
  }

  const resolvedProductKey = session.metadata?.productKey || PRODUCT_KEY;
  const resolvedPlan = session.metadata?.planKey || "monthly";
  const paymentRef = paymentCollection.doc(session.id);
  const entitlementRef = entitlementCollection.doc(uid);
  let granted = false;
  await db.runTransaction(async transaction => {
    const [previousPayment, refund] = await Promise.all([
      transaction.get(paymentRef),
      session.payment_intent
        ? transaction.get(refundCollection.doc(typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent.id))
        : Promise.resolve(null)
    ]);
    if (previousPayment.exists && previousPayment.data().firebaseUid !== uid) {
      throw new Error("Stripe Checkout Session is already linked to another account.");
    }
    if (refund?.exists || previousPayment.data()?.status === "refunded") return;
    transaction.set(paymentRef, {
      firebaseUid: uid,
      checkoutSessionId: session.id,
      paymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : null,
      productKey: resolvedProductKey,
      planKey: resolvedPlan,
      amountTotal: session.amount_total,
      currency: session.currency,
      status: "paid",
      paidAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    transaction.set(entitlementRef, {
      active: true,
      productKey: resolvedProductKey,
      planKey: resolvedPlan,
      purchaseType: resolvedPlan,
      lastCheckoutSessionId: session.id,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    granted = true;
  });
  return { active: granted, productKey: resolvedProductKey, planKey: resolvedPlan };
}

async function handleRefund(charge) {
  const paymentIntentId = typeof charge.payment_intent === "string" ? charge.payment_intent : null;
  if (!paymentIntentId || charge.amount_refunded < charge.amount) return;

  await refundCollection.doc(paymentIntentId).set({ refundedAt: FieldValue.serverTimestamp() }, { merge: true });
  const matches = await paymentCollection.where("paymentIntentId", "==", paymentIntentId).limit(1).get();
  if (matches.empty) return;

  const paymentDoc = matches.docs[0];
  const payment = paymentDoc.data();
  await paymentDoc.ref.set({ status: "refunded", refundedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  const remainingPaid = await paymentCollection
    .where("firebaseUid", "==", payment.firebaseUid)
    .where("status", "==", "paid")
    .limit(1)
    .get();
  await entitlementCollection.doc(payment.firebaseUid).set({
    active: !remainingPaid.empty,
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });
}

exports.orbitBilling = onRequest({
  region: REGION,
  maxInstances: 5,
  secrets: [stripeSecretKey]
}, async (req, res) => {
  try {
    if (!applyCors(req, res)) return;
    const path = routePath(req);

    if (path === "/checkout" && req.method === "POST") {
      const user = await requireUser(req);
      const origin = req.get("origin");
      if (!origin) return res.status(400).json({ error: "Open checkout from the OrbitLearn web app." });
      if (!/^https:\/\//i.test(origin) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
        return res.status(400).json({ error: "Checkout requires a secure web origin." });
      }

      const requestedPlan = req.body?.plan === "annual" ? "annual" : "monthly";
      const planConfig = PLANS[requestedPlan] || PLANS.monthly;
      const stripe = stripeClient();
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        client_reference_id: user.uid,
        customer_email: user.email || undefined,
        line_items: [{
          quantity: 1,
          price_data: {
            currency: planConfig.currency,
            unit_amount: planConfig.amountPaise,
            product_data: {
              name: planConfig.name,
              description: planConfig.description
            }
          }
        }],
        metadata: { firebaseUid: user.uid, productKey: planConfig.productKey, planKey: planConfig.planKey },
        payment_intent_data: { metadata: { firebaseUid: user.uid, productKey: planConfig.productKey, planKey: planConfig.planKey } },
        success_url: appReturnUrl(origin, "billing=success&session_id={CHECKOUT_SESSION_ID}"),
        cancel_url: appReturnUrl(origin, "billing=cancelled")
      });

      return res.status(200).json({ checkoutUrl: session.url });
    }

    if (path === "/verify" && req.method === "POST") {
      const user = await requireUser(req);
      const sessionId = String(req.body?.sessionId || "");
      if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return res.status(400).json({ error: "Invalid Checkout Session ID." });

      const session = await stripeClient().checkout.sessions.retrieve(sessionId);
      if (session.client_reference_id !== user.uid || session.metadata?.firebaseUid !== user.uid) {
        return res.status(403).json({ error: "This payment belongs to a different account." });
      }
      if (session.payment_status !== "paid") {
        return res.status(409).json({ error: "Payment is not confirmed yet. Refresh this page shortly." });
      }
      const entitlement = await grantEntitlement(session);
      if (!entitlement.active) return res.status(409).json({ error: "This payment was refunded and cannot unlock Pro." });
      return res.status(200).json(entitlement);
    }

    if (path === "/entitlement" && req.method === "GET") {
      const user = await requireUser(req);
      const snapshot = await entitlementCollection.doc(user.uid).get();
      const data = snapshot.exists ? snapshot.data() : {};
      return res.status(200).json({ active: data.active === true, productKey: data.productKey || null });
    }

    return res.status(404).json({ error: "Billing endpoint not found." });
  } catch (error) {
    const status = error.status || 500;
    if (status >= 500) logger.error("OrbitLearn billing request failed", { message: error.message });
    return res.status(status).json({ error: status >= 500 ? "Checkout is temporarily unavailable. Try again shortly." : error.message });
  }
});

exports.orbitBillingWebhook = onRequest({
  region: REGION,
  maxInstances: 5,
  secrets: [stripeSecretKey, stripeWebhookSecret]
}, async (req, res) => {
  if (req.method !== "POST") return res.status(405).send("Method not allowed.");
  let event;
  try {
    event = stripeClient().webhooks.constructEvent(
      req.rawBody,
      req.get("stripe-signature"),
      stripeWebhookSecret.value()
    );
  } catch (error) {
    logger.warn("Rejected Stripe webhook signature", { message: error.message });
    return res.status(400).send("Invalid Stripe webhook signature.");
  }

  try {
    if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type)) {
      const session = event.data.object;
      if (session.payment_status === "paid") await grantEntitlement(session);
    } else if (event.type === "charge.refunded") {
      await handleRefund(event.data.object);
    }
    return res.status(200).json({ received: true });
  } catch (error) {
    logger.error("Stripe webhook processing failed", { eventId: event.id, eventType: event.type, message: error.message });
    return res.status(500).send("Webhook processing failed.");
  }
});

const VERIFY_EMAIL_TEMPLATE_PATH = path.join(__dirname, "templates", "verifyEmail.html");
let cachedVerifyEmailTemplate = null;

function loadVerifyEmailTemplate() {
  if (cachedVerifyEmailTemplate) return cachedVerifyEmailTemplate;
  cachedVerifyEmailTemplate = fs.readFileSync(VERIFY_EMAIL_TEMPLATE_PATH, "utf8");
  return cachedVerifyEmailTemplate;
}

function escapeHtmlBasic(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

exports.orbitSendVerificationEmail = onRequest({
  region: REGION,
  maxInstances: 5,
  secrets: [resendApiKey]
}, async (req, res) => {
  try {
    const origin = req.get("origin");
    const allowed = allowedOrigins();
    if (origin && !allowed.has(origin) && origin !== "null") {
      return res.status(403).json({ error: "Origin not allowed." });
    }
    if (origin) res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
    res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });

    const user = await requireUser(req);
    const email = user.email;
    if (!email) return res.status(400).json({ error: "Authenticated user has no email address." });

    const studentName = String(req.body?.name || user.name || email.split("@")[0] || "Student").trim();
    const continueUrl = "https://orbitlearn.in/?verified=1";
    const actionLink = await getAuth().generateEmailVerificationLink(email, {
      url: continueUrl,
      handleCodeInApp: false
    });

    const apiKey = resendApiKey.value();
    if (!apiKey) {
      return res.status(503).json({ error: "Branded email sender is not configured yet.", fallback: true });
    }

    const html = loadVerifyEmailTemplate()
      .replace(/\{\{STUDENT_NAME\}\}/g, escapeHtmlBasic(studentName))
      .replace(/\{\{ACTION_LINK\}\}/g, actionLink);

    const resendResp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: "OrbitLearn <noreply@orbitlearn.in>",
        to: [email],
        reply_to: "support@orbitlearn.in",
        subject: "Verify your email to start learning — OrbitLearn",
        html
      })
    });

    const resendData = await resendResp.json().catch(() => null);
    if (!resendResp.ok) {
      logger.error("Resend email delivery failed", { status: resendResp.status, resendData });
      return res.status(502).json({ error: "Could not deliver verification email right now.", fallback: true });
    }

    return res.status(200).json({ sent: true, id: resendData?.id || null, from: "OrbitLearn <noreply@orbitlearn.in>" });
  } catch (error) {
    const status = error.status || 500;
    logger.error("orbitSendVerificationEmail failed", { message: error.message });
    return res.status(status).json({ error: error.message || "Could not send verification email.", fallback: status >= 500 });
  }
});
