"use strict";

// Textbook question banks: admin generation (Claude faked), Set 1 verification against the PDF,
// publishing, and free / Pro reading. Runs against the Auth + Firestore emulators: npm test.

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const PROJECT = process.env.GCLOUD_PROJECT;
assert.ok(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST && PROJECT,
  "Run through `npm test` so the Firebase emulators are started.");

const functions = require("../index.js");
const jobs = require("../content/jobs");
const generator = require("../content/generator");
const store = require("../content/store");
const verify = require("../content/verify");
const practice = require("../content/practice");
const sanitize = require("../content/sanitize");
const adminAccess = require("../content/adminAccess");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");

const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`;
const FIRESTORE = `http://${process.env.FIRESTORE_EMULATOR_HOST}`;
const WEB_ORIGIN = "https://orbitlearn.in";
const CHAPTER = "cbse-10-mathematics-ch4";
const DAY = 24 * 60 * 60 * 1000;

// ---------- in-memory Cloud Storage ----------
const files = new Map();
store.setStorageForTests({
  async save(path, buffer) { files.set(path, Buffer.from(buffer)); },
  async download(path) {
    if (!files.has(path)) throw new Error("No such object");
    return files.get(path);
  },
  async exists(path) { return files.has(path); },
  async signedUrl(path) { return `https://storage.test/${path}`; }
});

// ---------- fake Claude ----------
// The "textbook": Exercise 4.1 has 3 questions, Exercise 4.2 has 2 (one with sub-parts).
const TEXTBOOK = [
  { exercise: "EXERCISE 4.1", ref: "1(i)", text: "Check whether (x + 1)² = 2(x – 3) is a quadratic equation." },
  { exercise: "EXERCISE 4.1", ref: "1(ii)", text: "Check whether x² – 2x = (–2)(3 – x) is a quadratic equation." },
  { exercise: "EXERCISE 4.1", ref: "2", text: "Represent the following situation in the form of quadratic equation: the area of a rectangular plot is 528 m²." },
  { exercise: "EXERCISE 4.2", ref: "1", text: "Find the roots of the quadratic equation x² – 3x – 10 = 0 by factorisation." },
  { exercise: "EXERCISE 4.2", ref: "2", text: "Find two numbers whose sum is 27 and product is 182." }
];
let claudeCalls = 0;
let dropFromTranscript = null; // ref the "model" forgets to copy, to exercise verification

function reply(parsed) {
  return {
    finalMessage: async () => ({
      stop_reason: "end_turn",
      model: "claude-opus-5-5",
      parsed_output: parsed,
      usage: { input_tokens: 1000, output_tokens: 2000, cache_read_input_tokens: 30000, cache_creation_input_tokens: 0 }
    })
  };
}

const poolPrompts = [];
generator.setClientForTests({
  beta: {
    messages: {
      stream(params) {
        claudeCalls += 1;
        assert.equal(params.model, "claude-opus-5-5");
        assert.deepEqual(params.betas, ["server-side-fallback-2026-07-01"]);
        assert.equal(params.fallbacks, "default");
        const doc = params.messages[0].content[0];
        assert.equal(doc.type, "document");
        assert.deepEqual(doc.cache_control, { type: "ephemeral" });
        assert.ok(Buffer.from(doc.source.data, "base64").toString("latin1").startsWith("%PDF-"));
        const text = params.messages[0].content[1].text;
        if (text.includes("List every end-of-section")) {
          return reply({
            exercises: [
              { heading: "EXERCISE 4.1", page: 73, questionRefs: ["1(i)", "1(ii)", "2"] },
              { heading: "EXERCISE 4.2", page: 76, questionRefs: ["1", "2"] }
            ],
            topics: [
              { name: "Quadratic Equations", summary: "Standard form", questionCount: 30 },
              { name: "Solution by Factorisation", summary: "Splitting the middle term", questionCount: 20 }
            ]
          });
        }
        if (text.startsWith("Transcribe the block") || text.startsWith("Transcribe only these questions")) {
          const heading = text.match(/"([^"]+)"/)[1];
          return reply({
            heading,
            questions: TEXTBOOK.filter(q => q.exercise === heading && q.ref !== dropFromTranscript).map(q => ({
              ref: q.ref, question: q.text, isMultipleChoice: false, options: [], correct: "",
              solutionSteps: ["Expand.", "Compare with ax² + bx + c = 0."], finalAnswer: "Yes",
              table: [], diagramSvg: q.ref === "2" ? "<svg onload=\"alert(1)\"></svg>" : "", figureNote: ""
            }))
          });
        }
        if (text.startsWith("Read this chapter's EXERCISE blocks")) return reply({ items: TEXTBOOK });
        if (text.includes("new CBSE board-exam practice questions")) {
          poolPrompts.push(text);
          const count = Number(text.match(/Write (\d+) new/)[1]);
          const types = ["mcq", "assertion_reason", "very_short", "short", "long", "case_based"];
          return reply({
            questions: Array.from({ length: count }, (_, i) => {
              const type = types[i % types.length];
              const choice = type === "mcq" || type === "assertion_reason";
              return {
                type, question: `Pro question ${crypto.randomUUID()}`,
                options: choice ? ["1", "2", "3", "4"] : [], correct: choice ? "B" : "",
                solutionSteps: ["Step one", "Step two"], finalAnswer: "2", table: [], diagramSvg: "", figureNote: ""
              };
            })
          });
        }
        if (text.startsWith("Check each question's answer")) {
          const list = JSON.parse(text.slice(text.indexOf("[")));
          return reply({ results: list.map((q, i) => ({ id: q.id, agrees: i !== 0, note: i === 0 ? "Final answer should be No." : "" })) });
        }
        throw new Error(`Unexpected prompt: ${text.slice(0, 60)}`);
      }
    }
  }
});

// Run the Cloud Tasks chain in-process.
const queue = [];
jobs.setEnqueueForTests(async task => { queue.push(task); });
async function drain() {
  while (queue.length) await jobs.runTask(queue.shift(), { apiKey: "test" });
}

// ---------- helpers ----------
async function newUser(label, claims) {
  const email = `${label}-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const signUp = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "password123", returnSecureToken: true })
  }).then(r => r.json());
  if (!claims) return { uid: signUp.localId, idToken: signUp.idToken };
  await getAuth().setCustomUserClaims(signUp.localId, claims);
  const signIn = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-key`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "password123", returnSecureToken: true })
  }).then(r => r.json());
  return { uid: signUp.localId, idToken: signIn.idToken };
}

function call({ method = "GET", path = "/", user, origin = WEB_ORIGIN, body }) {
  const headers = {};
  if (origin !== undefined && origin !== null) headers.origin = origin;
  if (user) headers.authorization = `Bearer ${user.idToken}`;
  if (user?.session) headers["x-orbit-admin-session"] = user.session;
  const req = { method, url: path, body: body ?? {}, headers, get: name => headers[name.toLowerCase()] };
  return new Promise(resolve => {
    const res = {
      statusCode: 200, headersSent: {},
      status(code) { this.statusCode = code; return this; },
      set(key, value) { this.headersSent[key] = value; return this; },
      json(payload) { resolve({ status: this.statusCode, body: payload }); return this; },
      send(payload) { resolve({ status: this.statusCode, body: payload }); return this; }
    };
    Promise.resolve(functions.orbitContent(req, res)).catch(error => resolve({ status: 599, body: String(error) }));
  });
}

async function setProUntil(uid, ms) {
  // Same shape the server writes for a Launch Pass; getEntitlement() derives Pro from it.
  await getFirestore().collection("orbitBillingEntitlements").doc(uid).set({
    trial: { startedAt: Timestamp.fromMillis(ms - 3 * DAY), endsAt: Timestamp.fromMillis(ms), bonusGranted: false },
    proActiveUntil: Timestamp.fromMillis(ms)
  });
}

const PDF = Buffer.from("%PDF-1.7\n% fake chapter\n").toString("base64");
let admin, student, proStudent;
const ADMIN_PIN = "482913";

test.before(async () => {
  admin = await newUser("admin", { admin: true });
  student = await newUser("student");
  proStudent = await newUser("pro");
  await setProUntil(proStudent.uid, Date.now() + 30 * DAY);
  // The admin unlocks with their PIN; every admin call below carries the session token.
  await adminAccess.setPin(admin.uid, ADMIN_PIN);
  const unlocked = await call({ method: "POST", path: "/admin/unlock", user: admin, body: { pin: ADMIN_PIN } });
  assert.equal(unlocked.status, 200, JSON.stringify(unlocked.body));
  admin.session = unlocked.body.token;
});

// ---------- unit checks ----------

test("verification finds missing, extra, reordered and reworded exercise questions", () => {
  const verified = [
    { exercise: "EXERCISE 5.1", ref: "1", text: "Find the sum of the first ten terms" },
    { exercise: "EXERCISE 5.1", ref: "2(i)", text: "Write the first four terms of the AP" },
    { exercise: "EXERCISE 5.1", ref: "2(ii)", text: "Write the first four terms when a = 3" }
  ];
  const ok = verified.map((v, i) => ({ id: `q${i}`, exerciseHeading: "Exercise 5.1", exerciseNumber: v.ref, question: v.text }));
  assert.deepEqual(verify.compare(ok, verified), []);

  const missing = verify.compare(ok.slice(0, 2), verified);
  assert.deepEqual(missing.map(m => [m.kind, m.ref]), [["missing", "2(ii)"]]);

  const extra = verify.compare([...ok, { id: "x", exerciseHeading: "EXERCISE 5.1", exerciseNumber: "3", question: "Something else" }], verified);
  assert.deepEqual(extra.map(m => m.kind), ["extra"]);

  const reordered = verify.compare([ok[1], ok[0], ok[2]], verified);
  assert.deepEqual(reordered.map(m => m.kind), ["order"]);

  const reworded = verify.compare([ok[0], ok[1], { ...ok[2], question: "Describe an arithmetic progression" }], verified);
  assert.deepEqual(reworded.map(m => m.kind), ["wording"]);

  const accepted = verify.compare(ok.slice(0, 2), verified, ["missing|exercise 5.1|2(ii)"]);
  assert.equal(verify.blocking(accepted).length, 0);
});

test("generated SVG with scripts or links is dropped, plain drawings are kept", () => {
  assert.equal(sanitize.svg('<svg viewBox="0 0 10 10"><line x1="0" y1="0" x2="10" y2="10" stroke="black"/></svg>')[1], null);
  for (const bad of ['<svg onload="x()"></svg>', '<svg><script>x()</script></svg>', '<svg><a href="https://x">t</a></svg>',
    '<svg><image href="data:image/png;base64,AAA"/></svg>', "<div><svg></svg></div>", '<svg style="background:url(https://x)"></svg>']) {
    assert.equal(sanitize.svg(bad)[0], "", bad);
  }
});

test("sets are balanced across question types", () => {
  const pool = ["mcq", "short", "long"].flatMap(type => Array.from({ length: 10 }, (_, i) => ({ id: `${type}${i}`, type })));
  const set = practice.pickBalanced(pool, 15, "seed");
  const counts = set.reduce((acc, q) => ({ ...acc, [q.type]: (acc[q.type] || 0) + 1 }), {});
  assert.deepEqual(counts, { mcq: 5, short: 5, long: 5 });
});

// ---------- access ----------

test("admin routes need the admin claim", async () => {
  assert.equal((await call({ path: "/admin/me" })).status, 401);
  assert.equal((await call({ path: "/admin/me", user: student })).status, 403);
  assert.equal((await call({ method: "POST", path: "/admin/jobs", user: proStudent, body: { chapterId: CHAPTER } })).status, 403);
  assert.equal((await call({ path: "/admin/me", user: admin })).status, 200);
});

test("admin tools need the PIN: wrong PINs lock out, students can't unlock, lock ends the session", async () => {
  // A student (no admin claim) can't even try a PIN.
  assert.equal((await call({ method: "POST", path: "/admin/unlock", user: student, body: { pin: ADMIN_PIN } })).status, 403);
  await adminAccess.setPin(student.uid, "111111").catch(() => {}); // a PIN alone grants nothing
  assert.equal((await call({ method: "POST", path: "/admin/unlock", user: student, body: { pin: "111111" } })).status, 403);

  const other = await newUser("admin2", { admin: true });
  // Admin claim but no PIN yet: tools stay locked.
  let me = await call({ path: "/admin/me", user: other });
  assert.deepEqual([me.body.admin, me.body.pinSet, me.body.unlocked], [true, false, false]);
  assert.equal((await call({ method: "POST", path: "/admin/unlock", user: other, body: { pin: "123456" } })).body.code, "pin_not_set");
  const locked = await call({ path: "/admin/jobs", user: other });
  assert.equal(locked.status, 401);
  assert.equal(locked.body.code, "admin_locked");

  await adminAccess.setPin(other.uid, "905172");
  for (let i = 1; i <= 4; i++) {
    const wrong = await call({ method: "POST", path: "/admin/unlock", user: other, body: { pin: "000000" } });
    assert.equal(wrong.status, 401);
    assert.match(wrong.body.error, new RegExp(`${5 - i} tr`));
  }
  const fifth = await call({ method: "POST", path: "/admin/unlock", user: other, body: { pin: "000000" } });
  assert.equal(fifth.status, 423);
  const stillLocked = await call({ method: "POST", path: "/admin/unlock", user: other, body: { pin: "905172" } });
  assert.equal(stillLocked.status, 423, "even the right PIN waits out the lockout");
  assert.ok((await call({ path: "/admin/me", user: other })).body.lockedUntil);

  // After the lockout, the right PIN opens a session for this device only.
  await getFirestore().collection("adminAccess").doc(other.uid).update({ lockedUntil: 0 });
  const opened = await call({ method: "POST", path: "/admin/unlock", user: other, body: { pin: "905172" } });
  assert.equal(opened.status, 200);
  other.session = opened.body.token;
  assert.equal((await call({ path: "/admin/jobs", user: other })).status, 200);
  assert.equal((await call({ path: "/admin/jobs", user: { ...other, session: "made-up" } })).status, 401);
  me = await call({ path: "/admin/me", user: other });
  assert.equal(me.body.unlocked, true);
  const stored = (await getFirestore().collection("adminAccess").doc(other.uid).get()).data();
  assert.ok(!JSON.stringify(stored).includes("905172") && !JSON.stringify(stored).includes(other.session), "neither PIN nor token is stored");

  // Locking ends it.
  await call({ method: "POST", path: "/admin/lock", user: other });
  assert.equal((await call({ path: "/admin/jobs", user: other })).status, 401);
});

test("the Android app may read chapters but not use admin routes", async () => {
  assert.equal((await call({ path: "/chapters", user: student, origin: "null" })).status, 200);
  assert.equal((await call({ path: "/admin/me", user: admin, origin: "null" })).status, 403);
  assert.equal((await call({ path: "/chapters", user: student, origin: "https://evil.example" })).status, 403);
});

// ---------- the full flow ----------

test("long exercises are copied in parts and the pool follows each section's size", () => {
  const refs = Array.from({ length: 30 }, (_, i) => String(i + 1));
  const plan = jobs.planParts(
    [{ heading: "EXERCISE 1", questionRefs: refs }, { heading: "EXERCISE 2", questionRefs: ["1"] }],
    [{ name: "A", questionCount: 60 }, { name: "B", questionCount: 0 }, { name: "C", questionCount: 7 }]
  );
  assert.deepEqual(plan.exerciseParts.map(p => [p.exercise, p.start, p.refs.length]), [[0, 0, 12], [0, 12, 12], [0, 24, 6], [1, 0, 1]]);
  assert.deepEqual(plan.exerciseParts.flatMap(p => p.refs).slice(0, 30), refs, "every question, in order");
  assert.deepEqual(plan.poolParts.map(p => [p.topic, p.count]), [[0, 25], [0, 25], [0, 10], [2, 7]]);
  assert.equal(plan.poolSize, 67);
});

test("upload → generate → verify → review → publish, then free and Pro reading", async () => {
  // A job can't start without the PDF, and uploads must be PDFs.
  assert.equal((await call({ method: "POST", path: "/admin/jobs", user: admin, body: { chapterId: CHAPTER } })).status, 409);
  assert.equal((await call({ method: "POST", path: `/admin/textbooks/${CHAPTER}`, user: admin, body: { data: Buffer.from("hello").toString("base64") } })).status, 400);
  const upload = await call({ method: "POST", path: `/admin/textbooks/${CHAPTER}`, user: admin, body: { data: PDF } });
  assert.equal(upload.status, 200, JSON.stringify(upload.body));
  assert.equal((await call({ path: `/admin/textbooks/${CHAPTER}`, user: admin })).body.uploaded, true);

  // Generate. The "model" forgets Exercise 4.2 Q2 when copying.
  dropFromTranscript = "2";
  const started = await call({ method: "POST", path: "/admin/jobs", user: admin, body: { chapterId: CHAPTER } });
  assert.equal(started.status, 200, JSON.stringify(started.body));
  assert.equal((await call({ method: "POST", path: "/admin/jobs", user: admin, body: { chapterId: CHAPTER } })).status, 409, "one job per chapter at a time");
  const jobId = started.body.id;
  claudeCalls = 0;
  poolPrompts.length = 0;
  await drain();
  // No fixed pool size: the chapter map says its two sections support 30 + 20 questions.
  // map + 2 exercises + verify + 3 pool batches (25 + 5 for the first section, 20 for the second) + 3 answer checks (53 questions)
  assert.equal(claudeCalls, 1 + 2 + 1 + 3 + 3);
  assert.deepEqual(poolPrompts.map(p => Number(p.match(/Write (\d+) new/)[1])), [25, 5, 20]);
  assert.ok(!poolPrompts[0].includes("already exist"), "the first batch of a section has nothing to avoid");
  assert.ok(poolPrompts[1].includes("already exist") && poolPrompts[1].split("\n- Pro question").length - 1 === 25,
    "the second batch of a section is told the 25 questions already written for it");

  let job = (await call({ path: `/admin/jobs/${jobId}`, user: admin })).body;
  assert.equal(job.status, "awaiting_review", job.error);
  assert.equal(job.exerciseQuestions.length, 3, "two of 4.1 (Q2 dropped) + one of 4.2");
  assert.equal(job.poolQuestions.length, 50);
  assert.ok(job.usage.estimatedUsd > 0);
  assert.equal(job.exerciseQuestions.find(q => q.exerciseNumber === "1(i)").checkNote, "Final answer should be No.");
  assert.ok(job.exerciseQuestions.every(q => q.diagramSvg === ""), "unsafe SVG removed");

  // Verification caught both missing questions; publishing is blocked.
  assert.deepEqual(job.verification.mismatches.map(m => [m.kind, m.exercise, m.ref]).sort(),
    [["missing", "EXERCISE 4.1", "2"], ["missing", "EXERCISE 4.2", "2"]]);
  let published = await call({ method: "POST", path: `/admin/jobs/${jobId}/publish`, user: admin });
  assert.equal(published.status, 409);
  assert.match(published.body.error, /differs from the textbook in 2 places/);

  // Admin adds one missed question from the PDF, and accepts the other after checking it.
  const added = await call({
    method: "POST", path: `/admin/jobs/${jobId}/questions`, user: admin,
    body: { exerciseHeading: "EXERCISE 4.2", exerciseNumber: "2", question: TEXTBOOK[4].text, solutionSteps: ["Let the numbers be x and 27 – x."], finalAnswer: "13 and 14" }
  });
  assert.equal(added.status, 200, JSON.stringify(added.body));
  job = (await call({ path: `/admin/jobs/${jobId}`, user: admin })).body;
  assert.equal(job.verification.blocking, 1);
  const remaining = job.verification.mismatches.find(m => !m.accepted);
  job = (await call({ method: "POST", path: `/admin/jobs/${jobId}/mismatches/accept`, user: admin, body: { key: remaining.key } })).body;
  assert.equal(job.verification.blocking, 0);

  // Editing a Set 1 question into different wording re-blocks publishing, with no AI call.
  const callsBefore = claudeCalls;
  const target = job.exerciseQuestions.find(q => q.exerciseNumber === "1(ii)");
  await call({ method: "POST", path: `/admin/jobs/${jobId}/questions/${target.id}`, user: admin, body: { question: "Something unrelated entirely" } });
  job = (await call({ path: `/admin/jobs/${jobId}`, user: admin })).body;
  assert.equal(job.verification.blocking, 1);
  await call({ method: "POST", path: `/admin/jobs/${jobId}/questions/${target.id}`, user: admin, body: { question: TEXTBOOK[1].text } });
  job = (await call({ path: `/admin/jobs/${jobId}`, user: admin })).body;
  assert.equal(job.verification.blocking, 0);
  assert.equal(claudeCalls, callsBefore);

  published = await call({ method: "POST", path: `/admin/jobs/${jobId}/publish`, user: admin });
  assert.equal(published.status, 200, JSON.stringify(published.body));
  assert.equal(published.body.exerciseCount, 4);
  assert.equal(published.body.poolCount, 50);

  // From here on, nothing a student does calls Claude.
  const callsAtPublish = claudeCalls;

  // Free student: Set 1 in textbook order, and the chapter list shows it published.
  const chapters = (await call({ path: "/chapters", user: student })).body.chapters;
  const listed = chapters.find(c => c.id === CHAPTER);
  assert.equal(listed.published, true);
  assert.equal(listed.exerciseCount, 4);
  assert.equal(listed.proSetCount, 4);
  assert.ok(chapters.some(c => c.subject === "Social Science"));
  const bank = await call({ path: `/banks/${CHAPTER}`, user: student });
  assert.equal(bank.status, 200);
  assert.deepEqual(bank.body.questions.map(q => q.exerciseRef),
    ["EXERCISE 4.1 Q1(i)", "EXERCISE 4.1 Q1(ii)", "EXERCISE 4.2 Q1", "EXERCISE 4.2 Q2"]);
  assert.equal(bank.body.questions[0].warnings, undefined, "review notes are not published");
  assert.equal((await call({ path: "/banks/cbse-10-science-ch1", user: student })).status, 404);

  // Free students can't draw Pro sets, or read the pool from Firestore directly.
  const denied = await call({ method: "POST", path: "/practice-sets", user: student, body: { chapterId: CHAPTER } });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.code, "pro_required");
  const direct = await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/premiumQuestionPools/${CHAPTER}/chunks/000`,
    { headers: { Authorization: `Bearer ${proStudent.idToken}` } });
  assert.equal(direct.status, 403, "pool is readable only through the function");

  // Pro student: 15 new questions per set, never repeating, until the pool (50) runs out: 15+15+15+5.
  const seen = new Set();
  const sizes = [];
  for (let i = 0; i < 4; i += 1) {
    const drawn = await call({ method: "POST", path: "/practice-sets", user: proStudent, body: { chapterId: CHAPTER } });
    assert.equal(drawn.status, 200, JSON.stringify(drawn.body));
    assert.equal(drawn.body.set.number, i + 1);
    sizes.push(drawn.body.set.questions.length);
    for (const q of drawn.body.set.questions) {
      assert.ok(!seen.has(q.id), "no repeats");
      seen.add(q.id);
    }
    assert.equal(drawn.body.complete, i === 3);
  }
  assert.deepEqual(sizes, [15, 15, 15, 5]);
  const done = await call({ method: "POST", path: "/practice-sets", user: proStudent, body: { chapterId: CHAPTER } });
  assert.equal(done.body.complete, true);
  assert.equal(done.body.set, null);

  // Earlier sets can be opened again.
  const history = await call({ path: `/practice-sets?chapterId=${CHAPTER}`, user: proStudent });
  assert.equal(history.body.sets.length, 4);
  assert.equal(history.body.remaining, 0);
  assert.equal(history.body.sets[0].questions.length, 15);

  // Once Pro lapses, sets are closed again.
  await setProUntil(proStudent.uid, Date.now() - DAY);
  assert.equal((await call({ path: `/practice-sets?chapterId=${CHAPTER}`, user: proStudent })).status, 403);

  assert.equal(claudeCalls, callsAtPublish, "students never trigger a Claude call");

  // Published drafts are frozen.
  assert.equal((await call({ method: "POST", path: `/admin/jobs/${jobId}/questions/${target.id}`, user: admin, body: { question: "x" } })).status, 409);
});

test("a part that keeps failing marks the job failed, and retry resumes from that part", async () => {
  const chapterId = "cbse-10-science-ch2";
  await call({ method: "POST", path: `/admin/textbooks/${chapterId}`, user: admin, body: { data: PDF } });
  const started = await call({ method: "POST", path: "/admin/jobs", user: admin, body: { chapterId } });
  const jobId = started.body.id;
  const task = queue.shift();
  const original = generator.mapChapter;
  generator.mapChapter = async () => { throw new Error("overloaded"); };
  try {
    await assert.rejects(jobs.runTask(task, { apiKey: "t", retryCount: 0 }), /overloaded/);
    await jobs.runTask(task, { apiKey: "t", retryCount: jobs.MAX_ATTEMPTS - 1 });
  } finally {
    generator.mapChapter = original;
  }
  let job = (await call({ path: `/admin/jobs/${jobId}`, user: admin })).body;
  assert.equal(job.status, "failed");
  assert.match(job.error, /Reading the chapter failed: overloaded/);

  job = (await call({ method: "POST", path: `/admin/jobs/${jobId}/retry`, user: admin })).body;
  assert.equal(job.status, "generating");
  await drain();
  job = (await call({ path: `/admin/jobs/${jobId}`, user: admin })).body;
  assert.equal(job.status, "awaiting_review", job.error);
});
