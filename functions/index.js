"use strict";

const fs = require("fs");
const path = require("path");
const { initializeApp, getApps } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { onRequest } = require("firebase-functions/v2/https");
const { onMessagePublished } = require("firebase-functions/v2/pubsub");
const { onTaskDispatched } = require("firebase-functions/v2/tasks");
const { defineSecret, defineString } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");

if (!getApps().length) initializeApp({ projectId: process.env.GCLOUD_PROJECT || "first-project-6f4ed" });

const entitlements = require("./billing/entitlements");
const razorpay = require("./billing/razorpay");
const play = require("./billing/play");
const catalog = require("./content/catalog");
const jobs = require("./content/jobs");
const practice = require("./content/practice");
const contentStore = require("./content/store");
const adminAccess = require("./content/adminAccess");

const REGION = "asia-south1";
// Play Console > Monetization setup > Real-time developer notifications publishes to this topic.
const PLAY_RTDN_TOPIC = "play-billing-rtdn";

const razorpayKeyId = defineSecret("RAZORPAY_KEY_ID");
const razorpayKeySecret = defineSecret("RAZORPAY_KEY_SECRET");
const razorpayWebhookSecret = defineSecret("RAZORPAY_WEBHOOK_SECRET");
const razorpayPlanId = defineString("RAZORPAY_PLAN_ID", {
  default: "",
  description: "Razorpay plan id (plan_...) for the ₹75 monthly OrbitLearn Pro plan."
});
const resendApiKey = defineSecret("RESEND_API_KEY");
// Used only by the admin-started generation worker; students never trigger a Claude call.
const anthropicApiKey = defineSecret("ANTHROPIC_API_KEY");
const appUrl = defineString("ORBITLEARN_APP_URL", {
  default: "https://orbitlearn.in"
});

function razorpayCredentials() {
  return { keyId: razorpayKeyId.value(), keySecret: razorpayKeySecret.value() };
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
  const configured = appUrl.value();
  if (configured) {
    try {
      origins.push(new URL(configured).origin);
    } catch (_) {
      throw new Error("ORBITLEARN_APP_URL must be an absolute web URL.");
    }
  }
  return new Set(origins);
}

function routePath(req) {
  return new URL(req.url, "https://functions.invalid").pathname.replace(/\/+$/, "") || "/";
}

// The Android app loads from file://, so its requests carry Origin: null. It may only use the routes
// it needs; web checkout routes require a real web origin.
const ANDROID_ROUTES = new Set(["/entitlement", "/trial", "/trial/waitlist-bonus", "/play/verify"]);

function applyCors(req, res, androidAllowed = path => ANDROID_ROUTES.has(path)) {
  const origin = req.get("origin");
  const allowedAndroid = origin === "null" && (androidAllowed(routePath(req)) || req.method === "OPTIONS");
  if (origin && !allowedOrigins().has(origin) && !allowedAndroid) {
    res.status(403).json({ error: "This app origin is not allowed." });
    return false;
  }
  if (origin) res.set("Access-Control-Allow-Origin", origin);
  res.set("Vary", "Origin");
  res.set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Orbit-Admin-Session");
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
    const error = new Error("Sign in to continue.");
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

function entitlementResponse(uid, entitlement) {
  // playAccountId is what the Android app passes to Google Play when it starts a purchase.
  return { ...entitlement, playAccountId: play.playAccountIdFor(uid) };
}

// OrbitLearn Pro for the web and Android apps. Every route needs a signed-in Firebase user.
//   GET  /entitlement            Pro status (trial, Razorpay, Play) and plan details
//   POST /trial                  start the 3-day Launch Pass (once per account)
//   POST /trial/waitlist-bonus   add the one-time +2 day waitlist bonus
//   POST /razorpay/subscription  create (or reuse) the monthly subscription for Razorpay Checkout
//   POST /razorpay/verify        check Razorpay Checkout's payment signature, then sync
//   POST /razorpay/cancel        cancel the web subscription at the end of the paid month
//   POST /play/verify            verify and acknowledge a Google Play purchase from the Android app
exports.orbitBilling = onRequest({
  region: REGION,
  maxInstances: 5,
  secrets: [razorpayKeyId, razorpayKeySecret]
}, async (req, res) => {
  try {
    if (!applyCors(req, res)) return;
    const route = `${req.method} ${routePath(req)}`;
    const user = await requireUser(req);

    switch (route) {
      case "GET /entitlement":
        return res.status(200).json(entitlementResponse(user.uid, await entitlements.getEntitlement(user.uid)));
      case "POST /trial": {
        const { started, entitlement } = await entitlements.startTrial(user.uid);
        return res.status(200).json({ started, ...entitlementResponse(user.uid, entitlement) });
      }
      case "POST /trial/waitlist-bonus": {
        const { granted, entitlement } = await entitlements.grantWaitlistBonus(user.uid);
        return res.status(200).json({ granted, ...entitlementResponse(user.uid, entitlement) });
      }
      case "POST /razorpay/subscription": {
        const { subscriptionId, reused } = await razorpay.createSubscription(razorpayCredentials(), razorpayPlanId.value(), user);
        return res.status(200).json({
          subscriptionId,
          reused,
          keyId: razorpayKeyId.value(), // public key id for Razorpay Checkout; the key secret never leaves the server
          plan: entitlements.PLAN,
          prefill: { email: user.email || "", name: user.name || "" }
        });
      }
      case "POST /razorpay/verify":
        return res.status(200).json(entitlementResponse(user.uid, await razorpay.verifyCheckout(razorpayCredentials(), user, req.body)));
      case "POST /razorpay/cancel":
        return res.status(200).json(entitlementResponse(user.uid, await razorpay.cancelAtPeriodEnd(razorpayCredentials(), user)));
      case "POST /play/verify":
        return res.status(200).json(entitlementResponse(user.uid, await play.verifyPurchase(user, req.body)));
      default:
        return res.status(404).json({ error: "Billing endpoint not found." });
    }
  } catch (error) {
    const status = error.status || 500;
    if (status >= 500) logger.error("OrbitLearn billing request failed", { reason: error.message });
    return res.status(status).json({ error: status >= 500 ? "Billing is temporarily unavailable. Try again shortly." : error.message });
  }
});

// Razorpay webhook: Dashboard > Webhooks, URL .../orbitRazorpayWebhook, events subscription.*.
// Returning non-2xx makes Razorpay retry, so failures are reported as 500.
exports.orbitRazorpayWebhook = onRequest({
  region: REGION,
  maxInstances: 5,
  secrets: [razorpayKeyId, razorpayKeySecret, razorpayWebhookSecret]
}, async (req, res) => {
  if (req.method !== "POST") return res.status(405).send("Method not allowed.");
  if (!razorpay.verifyWebhookSignature(req.rawBody, req.get("x-razorpay-signature"), razorpayWebhookSecret.value())) {
    logger.warn("Rejected Razorpay webhook with an invalid signature");
    return res.status(400).send("Invalid signature.");
  }
  let event;
  try {
    event = JSON.parse(req.rawBody.toString("utf8"));
  } catch (_) {
    return res.status(400).send("Invalid JSON.");
  }
  const eventId = req.get("x-razorpay-event-id");
  try {
    const result = await entitlements.processEventOnce(eventId ? `razorpay_${eventId}` : null,
      () => razorpay.handleWebhookEvent(razorpayCredentials(), event));
    return res.status(200).json({ received: true, duplicate: Boolean(result?.duplicate) });
  } catch (error) {
    logger.error("Razorpay webhook processing failed", { eventId, event: event?.event, reason: error.message });
    return res.status(500).send("Webhook processing failed.");
  }
});

// Google Play real-time developer notifications (Pub/Sub). Throwing makes Pub/Sub redeliver.
exports.orbitPlayNotifications = onMessagePublished({
  topic: PLAY_RTDN_TOPIC,
  region: REGION,
  maxInstances: 5,
  retry: true
}, async event => {
  const message = event.data.message.json;
  const notificationType = message?.subscriptionNotification?.notificationType;
  try {
    const result = await entitlements.processEventOnce(`play_${event.id}`, () => play.handleNotification(message));
    logger.info("Processed Play notification", { notificationType, result });
  } catch (error) {
    // A 4xx-style error (wrong product, purchase bound to another account) will never succeed on retry.
    if (error.status && error.status < 500) {
      logger.warn("Skipped Play notification", { notificationType, reason: error.message });
      return;
    }
    throw error;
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
    logger.error("orbitSendVerificationEmail failed", { reason: error.message });
    return res.status(status).json({ error: error.message || "Could not send verification email.", fallback: status >= 500 });
  }
});

// ---------- Textbook question banks ----------
//
// Generate once, serve many. An admin uploads a chapter's NCERT PDF and starts one generation job;
// that is the only time Claude is called. Students then read the published questions for free.
//
// Students (signed in):
//   GET  /chapters                       Class 10 chapters, with what's published
//   GET  /banks/:chapterId               Set 1: the chapter's textbook exercise questions (free)
//   POST /practice-sets {chapterId}      Pro: the next 15 unseen questions from the chapter's pool
//   GET  /practice-sets?chapterId=...    Pro: the student's earlier sets, to practise again
// Admins: custom claim admin: true AND an unlocked PIN session (both set up with scripts/set-admin.js).
// Every admin route except me/unlock/lock needs the X-Orbit-Admin-Session header from /admin/unlock.
//   GET  /admin/me                                   {admin, pinSet, unlocked, expiresAt, lockedUntil}
//   POST /admin/unlock {pin}                         check the PIN: {token, expiresAt}; 5 wrong PINs lock it for 15 min
//   POST /admin/lock                                 end this device's admin session
//   POST /admin/textbooks/:chapterId                 upload the chapter PDF {data: base64}
//   GET  /admin/textbooks/:chapterId                 {uploaded, url} (short-lived link for the review view)
//   POST /admin/jobs {chapterId}                     start generation (size follows the PDF)
//   GET  /admin/jobs[?chapterId=]                    list jobs
//   GET  /admin/jobs/:jobId                          job with all draft questions and Set 1 differences
//   POST /admin/jobs/:jobId/questions                add a missed exercise question
//   POST /admin/jobs/:jobId/questions/:qid           save an edited question
//   POST /admin/jobs/:jobId/questions/:qid/delete    remove a question
//   POST /admin/jobs/:jobId/mismatches/accept {key, accepted}  mark a Set 1 difference as checked
//   POST /admin/jobs/:jobId/publish                  publish (blocked while Set 1 differs from the PDF)
//   POST /admin/jobs/:jobId/retry                    resume a failed job from the failed part
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

function contentAndroidRoute(path) {
  return path === "/chapters" || path.startsWith("/banks/") || path === "/practice-sets";
}

function requireAdmin(user) {
  if (user.admin !== true) {
    const error = new Error("Admins only.");
    error.status = 403;
    throw error;
  }
}

async function requirePro(user) {
  const entitlement = await entitlements.getEntitlement(user.uid);
  if (!entitlement.active) {
    const error = new Error("Pro practice sets need OrbitLearn Pro.");
    error.status = 403;
    error.code = "pro_required";
    throw error;
  }
}

async function routeContent(req, user) {
  const path = routePath(req);
  const method = req.method;
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const query = new URL(req.url, "https://functions.invalid").searchParams;
  let match;

  if (method === "GET" && path === "/chapters") return { chapters: await practice.chapterList() };
  if (method === "GET" && (match = path.match(/^\/banks\/([a-z0-9-]+)$/))) return practice.getBank(match[1]);
  if (path === "/practice-sets") {
    await requirePro(user);
    if (method === "POST") return practice.drawSet(user.uid, String(body.chapterId || ""));
    if (method === "GET") return practice.listSets(user.uid, String(query.get("chapterId") || ""));
  }

  if (!path.startsWith("/admin/")) return null;
  requireAdmin(user);
  const session = String(req.get("x-orbit-admin-session") || "");
  if (method === "GET" && path === "/admin/me") return { admin: true, uid: user.uid, ...(await adminAccess.status(user.uid, session)) };
  if (method === "POST" && path === "/admin/unlock") return adminAccess.unlock(user.uid, String(body.pin || ""));
  if (method === "POST" && path === "/admin/lock") {
    await adminAccess.lock(user.uid, session);
    return { locked: true };
  }
  await adminAccess.requireSession(user.uid, session);

  if ((match = path.match(/^\/admin\/textbooks\/([a-z0-9-]+)$/))) {
    const chapter = catalog.requireChapter(match[1]);
    if (method === "GET") {
      const uploaded = await contentStore.storage().exists(chapter.storagePath);
      let url = null;
      if (uploaded) url = await contentStore.storage().signedUrl(chapter.storagePath).catch(() => null);
      return { chapterId: chapter.id, uploaded, url };
    }
    if (method === "POST") {
      const buffer = Buffer.from(String(body.data || ""), "base64");
      if (!buffer.length || buffer.length > MAX_UPLOAD_BYTES) throw Object.assign(new Error("Send a PDF up to 20 MB (use scripts/upload-textbooks.js for larger files)."), { status: 400 });
      if (!contentStore.isPdf(buffer)) throw Object.assign(new Error("That file isn't a PDF."), { status: 400 });
      await contentStore.storage().save(chapter.storagePath, buffer);
      return { chapterId: chapter.id, uploaded: true, bytes: buffer.length };
    }
  }

  if (path === "/admin/jobs") {
    if (method === "GET") return { jobs: await jobs.listJobs(query.get("chapterId") || "") };
    if (method === "POST") return jobs.startJob(user, String(body.chapterId || ""));
  }
  if ((match = path.match(/^\/admin\/jobs\/([A-Za-z0-9-]+)(\/.*)?$/))) {
    const jobId = match[1];
    const rest = match[2] || "";
    if (method === "GET" && !rest) return jobs.getJob(jobId);
    if (method === "POST") {
      if (rest === "/questions") return jobs.addExerciseQuestion(jobId, body);
      let q;
      if ((q = rest.match(/^\/questions\/([A-Za-z0-9-]+)$/))) return jobs.saveQuestion(jobId, q[1], body);
      if ((q = rest.match(/^\/questions\/([A-Za-z0-9-]+)\/delete$/))) {
        await jobs.deleteQuestion(jobId, q[1]);
        return { deleted: true };
      }
      if (rest === "/mismatches/accept") {
        await jobs.acceptMismatch(jobId, String(body.key || ""), body.accepted !== false);
        return jobs.getJob(jobId);
      }
      if (rest === "/publish") return jobs.publish(user, jobId);
      if (rest === "/retry") {
        await jobs.retry(jobId);
        return jobs.getJob(jobId);
      }
    }
  }
  return null;
}

exports.orbitContent = onRequest({
  region: REGION,
  maxInstances: 10,
  memory: "512MiB",
  timeoutSeconds: 120
}, async (req, res) => {
  try {
    if (!applyCors(req, res, contentAndroidRoute)) return;
    const user = await requireUser(req);
    const result = await routeContent(req, user);
    if (result === null) return res.status(404).json({ error: "Content endpoint not found." });
    return res.status(200).json(result);
  } catch (error) {
    const status = error.status || 500;
    if (status >= 500) logger.error("OrbitLearn content request failed", { reason: error.message });
    return res.status(status).json({
      error: status >= 500 ? "Something went wrong. Try again shortly." : error.message,
      ...(error.code ? { code: error.code } : {})
    });
  }
});

// Runs one part of a generation job per task (see content/jobs.js). Only admins start jobs.
exports.orbitContentWorker = onTaskDispatched({
  region: REGION,
  secrets: [anthropicApiKey],
  timeoutSeconds: 1800,
  memory: "1GiB",
  retryConfig: { maxAttempts: jobs.MAX_ATTEMPTS, minBackoffSeconds: 60 },
  rateLimits: { maxConcurrentDispatches: 3 }
}, async req => {
  await jobs.runTask(req.data || {}, { apiKey: anthropicApiKey.value(), retryCount: req.retryCount || 0 });
});

