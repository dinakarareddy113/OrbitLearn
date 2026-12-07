"use strict";

// Admin PIN: a second lock on top of the admin claim. An admin account still sees and can use no
// admin tools until it enters its PIN in the app; the server checks the PIN and hands back a
// session token that every admin route requires. Students have no claim, so a PIN does nothing for them.
//
// adminAccess/{uid} (server only, closed to the app by firestore.rules):
//   pinHash, pinSalt   scrypt hash of the PIN (the PIN itself is never stored)
//   failed             wrong PINs in a row; at MAX_FAILS the account is locked for LOCK_MINUTES
//   lockedUntil        ms timestamp
//   sessions           { sha256(token): expiresAt ms }, one per unlocked device

const crypto = require("node:crypto");
const { getFirestore } = require("firebase-admin/firestore");

const COLLECTION = "adminAccess";
const SESSION_HOURS = 12;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const PIN_PATTERN = /^\d{6,12}$/;

function httpError(status, message, code) {
  return Object.assign(new Error(message), { status, ...(code ? { code } : {}) });
}

function ref(uid) {
  return getFirestore().collection(COLLECTION).doc(uid);
}

function hashPin(pin, salt) {
  return crypto.scryptSync(String(pin), Buffer.from(salt, "base64"), 32).toString("base64");
}

function tokenKey(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function liveSessions(sessions = {}, now = Date.now()) {
  return Object.fromEntries(Object.entries(sessions).filter(([, expiresAt]) => Number(expiresAt) > now));
}

/** Sets (or replaces) an admin's PIN and signs out every unlocked device. Used by scripts/set-admin.js. */
async function setPin(uid, pin) {
  if (!PIN_PATTERN.test(String(pin))) throw httpError(400, "The PIN must be 6 to 12 digits.");
  const salt = crypto.randomBytes(16).toString("base64");
  await ref(uid).set({ pinSalt: salt, pinHash: hashPin(pin, salt), failed: 0, lockedUntil: 0, sessions: {} });
}

async function removePin(uid) {
  await ref(uid).delete();
}

async function status(uid, token) {
  const data = (await ref(uid).get()).data();
  const now = Date.now();
  const expiresAt = token && data ? Number(liveSessions(data.sessions, now)[tokenKey(token)] || 0) : 0;
  return {
    pinSet: Boolean(data?.pinHash),
    unlocked: expiresAt > now,
    expiresAt: expiresAt > now ? new Date(expiresAt).toISOString() : null,
    lockedUntil: data?.lockedUntil > now ? new Date(data.lockedUntil).toISOString() : null
  };
}

/** Checks the PIN. Returns { token, expiresAt } or throws 401 (wrong), 423 (locked out) or 409 (no PIN set). */
async function unlock(uid, pin) {
  const db = getFirestore();
  const now = Date.now();
  const result = await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref(uid));
    const data = snapshot.data();
    if (!data?.pinHash) return { error: httpError(409, "No admin PIN is set for this account yet. The owner sets it with scripts/set-admin.js --pin.", "pin_not_set") };
    if (data.lockedUntil > now) {
      const minutes = Math.ceil((data.lockedUntil - now) / 60000);
      return { error: httpError(423, `Too many wrong PINs. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, "pin_locked") };
    }
    const given = Buffer.from(hashPin(String(pin || ""), data.pinSalt), "base64");
    const stored = Buffer.from(data.pinHash, "base64");
    const correct = PIN_PATTERN.test(String(pin || "")) && given.length === stored.length && crypto.timingSafeEqual(given, stored);
    if (!correct) {
      const failed = (data.failed || 0) + 1;
      if (failed >= MAX_FAILS) {
        tx.update(ref(uid), { failed: 0, lockedUntil: now + LOCK_MINUTES * 60000 });
        return { error: httpError(423, `Too many wrong PINs. Admin access is locked for ${LOCK_MINUTES} minutes.`, "pin_locked") };
      }
      tx.update(ref(uid), { failed });
      const left = MAX_FAILS - failed;
      return { error: httpError(401, `Wrong PIN. ${left} tr${left === 1 ? "y" : "ies"} left.`, "pin_wrong") };
    }
    const token = crypto.randomBytes(32).toString("base64url");
    const expiresAt = now + SESSION_HOURS * 3600000;
    tx.update(ref(uid), { failed: 0, lockedUntil: 0, sessions: { ...liveSessions(data.sessions, now), [tokenKey(token)]: expiresAt } });
    return { token, expiresAt: new Date(expiresAt).toISOString() };
  });
  if (result.error) throw result.error;
  return result;
}

async function lock(uid, token) {
  if (!token) return;
  const db = getFirestore();
  await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref(uid));
    if (!snapshot.exists) return;
    const sessions = liveSessions(snapshot.data().sessions);
    delete sessions[tokenKey(token)];
    tx.update(ref(uid), { sessions });
  });
}

/** Throws 401 { code: 'admin_locked' } unless the token is a live session for this admin. */
async function requireSession(uid, token) {
  const { unlocked } = await status(uid, token);
  if (!unlocked) throw httpError(401, "Admin tools are locked. Enter your admin PIN.", "admin_locked");
}

module.exports = { setPin, removePin, status, unlock, lock, requireSession, MAX_FAILS, PIN_PATTERN };
