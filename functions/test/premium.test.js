"use strict";

// Pro content: the upload script publishes content/premium/*.json, and firestore.rules return it only to
// students whose server-side Pro status (proActiveUntil) is current. Runs against the emulators: npm test.

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

const PROJECT = process.env.GCLOUD_PROJECT;
assert.ok(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST && PROJECT,
  "Run through `npm test` so the Firebase emulators are started.");

const { initializeApp, getApps } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
if (!getApps().length) initializeApp({ projectId: PROJECT });

const ROOT = path.join(__dirname, "..", "..");
const FIRESTORE = `http://${process.env.FIRESTORE_EMULATOR_HOST}`;
const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`;
const DAY = 24 * 60 * 60 * 1000;

async function newUser(label) {
  const response = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: `${label}-${crypto.randomUUID().slice(0, 8)}@example.com`, password: "password123", returnSecureToken: true })
  });
  const data = await response.json();
  return { uid: data.localId, idToken: data.idToken };
}

async function setProUntil(uid, ms) {
  await getFirestore().collection("orbitBillingEntitlements").doc(uid).set({ proActiveUntil: ms === null ? null : Timestamp.fromMillis(ms) });
}

async function getDoc(docPath, idToken) {
  const response = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${docPath}`,
    { headers: idToken ? { Authorization: `Bearer ${idToken}` } : {} });
  return { status: response.status, body: await response.json() };
}

const papers = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "premium", "past-papers.json"), "utf8"));
const sets = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "premium", "important-questions.json"), "utf8"));

test.before(() => {
  const output = execFileSync(process.execPath, [path.join(ROOT, "scripts", "upload-premium-content.js"), "--project", PROJECT], { encoding: "utf8" });
  assert.match(output, /premiumPastPapers: 20 to write/);
  assert.match(output, /premiumImportantSets: 15 to write/);
});

test("upload script published every Pro paper and important set", async () => {
  const db = getFirestore();
  assert.equal((await db.collection("premiumPastPapers").get()).size, papers.length);
  assert.equal((await db.collection("premiumImportantSets").get()).size, sets.length);
  const paper = (await db.collection("premiumPastPapers").doc("cbse-2023-math").get()).data();
  assert.equal(paper.questions.length, papers.find(p => p.id === "cbse-2023-math").questions.length);
  const ch5 = (await db.collection("premiumImportantSets").doc("mathematics-ch5").get()).data();
  assert.equal(ch5.questions.length, 15);
  assert.equal(ch5.questions.every(q => q.section === "important"), true);
  assert.equal((await db.collection("premiumPastPapers").doc("cbse-2024-math").get()).exists, false, "the free sample paper stays in the app");
});

test("upload script removes content that was deleted from the JSON", async () => {
  await getFirestore().collection("premiumPastPapers").doc("old-removed-paper").set({ title: "stale" });
  const output = execFileSync(process.execPath, [path.join(ROOT, "scripts", "upload-premium-content.js"), "--project", PROJECT], { encoding: "utf8" });
  assert.match(output, /premiumPastPapers: 20 to write, 1 stale to delete/);
  assert.equal((await getFirestore().collection("premiumPastPapers").doc("old-removed-paper").get()).exists, false);
});

test("only students with current Pro can read Pro content", async () => {
  const pro = await newUser("pro");
  const expired = await newUser("expired");
  const neverPro = await newUser("free");
  const nullPro = await newUser("null");
  await setProUntil(pro.uid, Date.now() + 3 * DAY);
  await setProUntil(expired.uid, Date.now() - 1000);
  await setProUntil(nullPro.uid, null);

  const proPaper = await getDoc("premiumPastPapers/cbse-2023-math", pro.idToken);
  assert.equal(proPaper.status, 200);
  assert.ok(proPaper.body.fields.questions.arrayValue.values.length > 0);
  assert.equal((await getDoc("premiumImportantSets/mathematics-ch1", pro.idToken)).status, 200);

  for (const [label, token] of [["expired", expired.idToken], ["never had Pro", neverPro.idToken], ["proActiveUntil null", nullPro.idToken], ["signed out", null]]) {
    assert.equal((await getDoc("premiumPastPapers/cbse-2023-math", token)).status, 403, `${label}: paper`);
    assert.equal((await getDoc("premiumImportantSets/mathematics-ch1", token)).status, 403, `${label}: important set`);
  }
});

test("nobody can list or write Pro content from the app", async () => {
  const pro = await newUser("pro-writer");
  await setProUntil(pro.uid, Date.now() + DAY);
  const list = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/premiumPastPapers`,
    { headers: { Authorization: `Bearer ${pro.idToken}` } });
  assert.equal(list.status, 403, "listing would let one request download the whole archive");
  const write = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/premiumPastPapers/cbse-2023-math`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${pro.idToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { title: { stringValue: "edited" } } })
  });
  assert.equal(write.status, 403);
});
