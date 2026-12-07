"use strict";

// One generation job per chapter build. An admin starts it; it runs as a chain of Cloud Tasks,
// one part per task, so a slow or failed part is retried on its own:
//   map → exercise × N → verify → pool × P → check × C → awaiting_review
// There is no fixed number of questions: Set 1 is every exercise question the PDF has, and the
// Pro pool is as large as the chapter map says each section's content supports.
// Drafts live in contentJobs/{jobId}/questions/{questionId} until an admin publishes them.

const crypto = require("node:crypto");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const catalog = require("./catalog");
const generator = require("./generator");
const sanitize = require("./sanitize");
const verify = require("./verify");
const { storage, writeChunked } = require("./store");
const { MARKS } = require("./schemas");

const JOBS = "contentJobs";
const POOL_BATCH = 25;      // Pro questions per Claude call
const EXERCISE_PART = 12;  // exercise questions copied per Claude call, so long exercises never get cut off
// Only a guard against a misread chapter map running up the bill; real NCERT sections sit far below it.
const TOPIC_CEILING = 120;
const CHECK_BATCH = 25;
const MAX_ATTEMPTS = 3;

let enqueueOverride = null;

/** Tests run the chain in-process instead of through Cloud Tasks. */
function setEnqueueForTests(fn) {
  enqueueOverride = fn;
}

async function enqueue(task) {
  if (enqueueOverride) return enqueueOverride(task);
  const { getFunctions } = require("firebase-admin/functions");
  return getFunctions().taskQueue("locations/asia-south1/functions/orbitContentWorker").enqueue(task, {
    dispatchDeadlineSeconds: 1800
  });
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function jobRef(jobId) {
  return getFirestore().collection(JOBS).doc(jobId);
}

function questionsRef(jobId) {
  return jobRef(jobId).collection("questions");
}

function iso(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  return new Date(value).toISOString();
}

function publicJob(id, data) {
  return {
    id,
    chapterId: data.chapterId,
    status: data.status,
    phase: data.step?.phase || null,
    progress: data.progress || "",
    error: data.error || "",
    poolSize: data.poolSize,
    exercises: (data.plan?.exercises || []).map(e => ({ heading: e.heading, page: e.page, count: e.questionRefs.length })),
    topics: (data.plan?.topics || []).map(t => t.name),
    topicCounts: (data.plan?.topics || []).map(t => ({ name: t.name, count: t.questionCount || 0 })),
    counts: data.counts || { exercise: 0, pool: 0 },
    verification: {
      ran: Boolean(data.verification?.ran),
      mismatches: data.verification?.mismatches || [],
      blocking: verify.blocking(data.verification?.mismatches).length
    },
    usage: data.usage || {},
    createdBy: data.createdBy || "",
    createdAt: iso(data.createdAt),
    updatedAt: iso(data.updatedAt),
    publishedAt: iso(data.publishedAt),
    publishedVersion: data.publishedVersion || null
  };
}

// ---------- admin actions ----------

async function startJob(admin, chapterId) {
  const chapter = catalog.requireChapter(chapterId);
  if (!(await storage().exists(chapter.storagePath))) {
    throw httpError(409, "Upload this chapter's textbook PDF first.");
  }
  const running = await getFirestore().collection(JOBS)
    .where("chapterId", "==", chapter.id)
    .where("status", "in", ["queued", "generating"])
    .limit(1).get();
  if (!running.empty) throw httpError(409, "This chapter is already being generated.");
  const jobId = `${chapter.id}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
  await jobRef(jobId).set({
    chapterId: chapter.id,
    status: "queued",
    step: { phase: "map", index: 0 },
    poolSize: 0,
    progress: "Waiting to start",
    counts: { exercise: 0, pool: 0 },
    usage: {},
    createdBy: admin.uid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  });
  await enqueue({ jobId, phase: "map", index: 0 });
  return publicJob(jobId, (await jobRef(jobId).get()).data());
}

async function listJobs(chapterId) {
  let query = getFirestore().collection(JOBS).orderBy("createdAt", "desc").limit(100);
  if (chapterId) query = getFirestore().collection(JOBS).where("chapterId", "==", chapterId).orderBy("createdAt", "desc").limit(20);
  const snapshot = await query.get();
  return snapshot.docs.map(doc => publicJob(doc.id, doc.data()));
}

async function loadQuestions(jobId) {
  const snapshot = await questionsRef(jobId).orderBy("order").get();
  return snapshot.docs.map(doc => doc.data());
}

async function getJob(jobId) {
  const snapshot = await jobRef(jobId).get();
  if (!snapshot.exists) throw httpError(404, "Job not found.");
  const questions = await loadQuestions(jobId);
  return {
    ...publicJob(jobId, snapshot.data()),
    exerciseQuestions: questions.filter(q => q.section === "exercise"),
    poolQuestions: questions.filter(q => q.section === "pro")
  };
}

function set1ForCompare(questions) {
  return questions.filter(q => q.section === "exercise").map(q => ({
    id: q.id, exerciseHeading: q.exerciseHeading, exerciseNumber: q.exerciseNumber, question: q.question
  }));
}

async function refreshVerification(jobId) {
  const snapshot = await jobRef(jobId).get();
  const data = snapshot.data();
  if (!data.verification?.ran) return;
  const mismatches = verify.compare(set1ForCompare(await loadQuestions(jobId)), data.verification.items || [], data.verification.accepted || []);
  await jobRef(jobId).update({ "verification.mismatches": mismatches, updatedAt: FieldValue.serverTimestamp() });
}

function assertEditable(data) {
  if (!data) throw httpError(404, "Job not found.");
  if (data.status !== "awaiting_review") throw httpError(409, "Only a finished, unpublished draft can be edited.");
}

async function saveQuestion(jobId, questionId, input) {
  const snapshot = await jobRef(jobId).get();
  assertEditable(snapshot.data());
  const ref = questionsRef(jobId).doc(String(questionId));
  const current = await ref.get();
  if (!current.exists) throw httpError(404, "Question not found.");
  const previous = current.data();
  const merged = { ...previous, ...pickEditable(input) };
  const { question } = sanitize.question({ ...merged, warnings: [] }, { id: previous.id, section: previous.section });
  const stored = {
    ...question,
    order: previous.order,
    exerciseHeading: previous.exerciseHeading || "",
    exerciseNumber: previous.exerciseNumber || "",
    checkNote: "",
    editedByAdmin: true
  };
  await ref.set(stored);
  if (previous.section === "exercise") await refreshVerification(jobId);
  return stored;
}

function pickEditable(input = {}) {
  const out = {};
  for (const key of ["question", "options", "correct", "solutionSteps", "finalAnswer", "table", "diagramSvg", "figureNote", "topic"]) {
    if (input[key] !== undefined) out[key] = input[key];
  }
  if (input.exerciseNumber !== undefined) out.exerciseNumber = String(input.exerciseNumber).slice(0, 40);
  return out;
}

async function deleteQuestion(jobId, questionId) {
  const snapshot = await jobRef(jobId).get();
  assertEditable(snapshot.data());
  const ref = questionsRef(jobId).doc(String(questionId));
  const current = await ref.get();
  if (!current.exists) throw httpError(404, "Question not found.");
  await ref.delete();
  const section = current.data().section === "exercise" ? "counts.exercise" : "counts.pool";
  await jobRef(jobId).update({ [section]: FieldValue.increment(-1) });
  if (current.data().section === "exercise") await refreshVerification(jobId);
}

/** Adds an exercise question the generator missed, copied by the admin from the PDF. */
async function addExerciseQuestion(jobId, input) {
  const snapshot = await jobRef(jobId).get();
  assertEditable(snapshot.data());
  const heading = sanitize.text(input.exerciseHeading, 80);
  const number = sanitize.text(input.exerciseNumber, 40);
  if (!heading || !number) throw httpError(400, "Give the exercise heading and question number.");
  const questions = await loadQuestions(jobId);
  const after = questions.filter(q => q.section === "exercise" && verify.normHeading(q.exerciseHeading) === verify.normHeading(heading));
  const order = Number(input.order) || ((after.length ? after[after.length - 1].order : 0) + 0.5);
  const id = `${snapshot.data().chapterId}-ex-add-${crypto.randomBytes(3).toString("hex")}`;
  const { question } = sanitize.question({ ...input, type: input.options?.length ? "mcq" : "exercise" }, {
    id, section: "exercise", exerciseRef: `${heading} Q${number}`
  });
  const stored = { ...question, order, exerciseHeading: heading, exerciseNumber: number, checkNote: "", editedByAdmin: true };
  await questionsRef(jobId).doc(id).set(stored);
  await jobRef(jobId).update({ "counts.exercise": FieldValue.increment(1) });
  await refreshVerification(jobId);
  return stored;
}

async function acceptMismatch(jobId, key, accepted = true) {
  const snapshot = await jobRef(jobId).get();
  assertEditable(snapshot.data());
  const known = (snapshot.data().verification?.mismatches || []).some(item => item.key === key);
  if (!known) throw httpError(404, "That difference is no longer listed.");
  await jobRef(jobId).update({
    "verification.accepted": accepted ? FieldValue.arrayUnion(key) : FieldValue.arrayRemove(key)
  });
  await refreshVerification(jobId);
}

async function publish(admin, jobId) {
  const snapshot = await jobRef(jobId).get();
  const data = snapshot.data();
  assertEditable(data);
  const blocking = verify.blocking(data.verification?.mismatches);
  if (!data.verification?.ran) throw httpError(409, "Set 1 hasn't been checked against the PDF yet.");
  if (blocking.length) {
    throw httpError(409, `Set 1 still differs from the textbook in ${blocking.length} place${blocking.length === 1 ? "" : "s"}. Fix or accept each one first.`);
  }
  const chapter = catalog.requireChapter(data.chapterId);
  const questions = await loadQuestions(jobId);
  const exercise = questions.filter(q => q.section === "exercise");
  const pool = questions.filter(q => q.section === "pro");
  if (!exercise.length) throw httpError(409, "Set 1 has no questions.");
  const version = Date.now();
  const strip = q => {
    const { order, checkNote, editedByAdmin, warnings, ...rest } = q;
    return { ...rest, grade: chapter.grade, subject: chapter.subject, chapterId: chapter.id, chapterName: chapter.name };
  };
  const meta = {
    chapterId: chapter.id,
    curriculum: chapter.curriculum,
    grade: chapter.grade,
    subject: chapter.subject,
    chapterNumber: chapter.number,
    chapterName: chapter.name,
    book: chapter.book,
    version,
    jobId,
    publishedBy: admin.uid,
    publishedAt: FieldValue.serverTimestamp()
  };
  await writeChunked("questionBanks", chapter.id, meta, exercise.map(strip));
  await writeChunked("premiumQuestionPools", chapter.id, meta, pool.map(strip));
  await jobRef(jobId).update({
    status: "published",
    publishedVersion: version,
    publishedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  });
  return { chapterId: chapter.id, version, exerciseCount: exercise.length, poolCount: pool.length };
}

async function retry(jobId) {
  const snapshot = await jobRef(jobId).get();
  const data = snapshot.data();
  if (!data) throw httpError(404, "Job not found.");
  if (data.status !== "failed") throw httpError(409, "Only a failed job can be retried.");
  await jobRef(jobId).update({ status: "generating", error: "", updatedAt: FieldValue.serverTimestamp() });
  await enqueue({ jobId, phase: data.step.phase, index: data.step.index });
}

// ---------- the worker ----------

/** Splits each exercise into parts of EXERCISE_PART questions and each topic into Pro batches. */
function planParts(exercises, topics) {
  const exerciseParts = [];
  exercises.forEach((exercise, e) => {
    for (let start = 0; start < exercise.questionRefs.length; start += EXERCISE_PART) {
      exerciseParts.push({ exercise: e, start, refs: exercise.questionRefs.slice(start, start + EXERCISE_PART) });
    }
  });
  const poolParts = [];
  topics.forEach((topic, t) => {
    const parts = Math.ceil(topic.questionCount / POOL_BATCH);
    for (let part = 0; part < parts; part++) {
      poolParts.push({ topic: t, part, parts, count: Math.min(POOL_BATCH, topic.questionCount - part * POOL_BATCH) });
    }
  });
  return { exerciseParts, poolParts, poolSize: topics.reduce((sum, t) => sum + t.questionCount, 0) };
}

function nextStep(data, phase, index) {
  const exerciseParts = data.plan?.exerciseParts?.length || 0;
  const poolParts = data.plan?.poolParts?.length || 0;
  const checkBatches = data.checkBatches || 0;
  if (phase === "map") return exerciseParts ? { phase: "exercise", index: 0 } : { phase: "verify", index: 0 };
  if (phase === "exercise") return index + 1 < exerciseParts ? { phase: "exercise", index: index + 1 } : { phase: "verify", index: 0 };
  if (phase === "verify") return poolParts ? { phase: "pool", index: 0 } : { phase: "check", index: 0 };
  if (phase === "pool") return index + 1 < poolParts ? { phase: "pool", index: index + 1 } : { phase: "check", index: 0 };
  if (phase === "check") return index + 1 < checkBatches ? { phase: "check", index: index + 1 } : { phase: "done", index: 0 };
  return { phase: "done", index: 0 };
}

function progressText(data, step) {
  const plan = data.plan || {};
  switch (step.phase) {
    case "map": return "Reading the chapter";
    case "exercise": {
      const part = plan.exerciseParts?.[step.index];
      const heading = plan.exercises?.[part?.exercise]?.heading || "exercise";
      return `Copying ${heading} (part ${step.index + 1} of ${plan.exerciseParts?.length || 1})`;
    }
    case "verify": return "Checking Set 1 against the PDF";
    case "pool": {
      const part = plan.poolParts?.[step.index];
      const topic = plan.topics?.[part?.topic]?.name || "the chapter";
      return `Writing Pro questions on ${topic} (batch ${step.index + 1} of ${plan.poolParts?.length || 1}, ${data.poolSize || 0} questions in all)`;
    }
    case "check": return `Checking answers (batch ${step.index + 1} of ${data.checkBatches || 1})`;
    default: return "Ready for review";
  }
}

async function writeQuestions(jobId, questions) {
  const batch = getFirestore().batch();
  for (const q of questions) batch.set(questionsRef(jobId).doc(q.id), q);
  await batch.commit();
}

async function runPart(jobId, phase, index, ctx) {
  const ref = jobRef(jobId);
  const data = (await ref.get()).data();
  const chapter = catalog.requireChapter(data.chapterId);
  const update = {};
  let usage = {};

  if (phase === "map") {
    const result = await generator.mapChapter(ctx);
    usage = result.usage;
    const exercises = result.parsed.exercises
      .map(e => ({ heading: sanitize.text(e.heading, 80), page: Number(e.page) || 0, questionRefs: e.questionRefs.map(r => sanitize.text(r, 40)).filter(Boolean) }))
      .filter(e => e.heading && e.questionRefs.length);
    const topics = result.parsed.topics.map(t => ({
      name: sanitize.text(t.name, 200),
      summary: sanitize.text(t.summary, 400),
      questionCount: Math.min(TOPIC_CEILING, Math.max(0, Math.round(Number(t.questionCount) || 0)))
    })).filter(t => t.name);
    const parts = planParts(exercises, topics);
    update.plan = { exercises, topics, exerciseParts: parts.exerciseParts, poolParts: parts.poolParts };
    update.poolSize = parts.poolSize;
  } else if (phase === "exercise") {
    const part = data.plan.exerciseParts[index];
    const exercise = data.plan.exercises[part.exercise];
    const result = await generator.transcribeExercise(ctx, exercise, part.refs);
    usage = result.usage;
    const questions = result.parsed.questions.map((item, i) => {
      const n = part.start + i;
      const id = `${chapter.id}-ex${part.exercise + 1}-${n + 1}`;
      const { question } = sanitize.question({
        ...item,
        options: item.isMultipleChoice ? item.options : [],
        type: item.isMultipleChoice ? "mcq" : "exercise"
      }, { id, section: "exercise", exerciseRef: `${exercise.heading} Q${item.ref}`, topic: chapter.name });
      return { ...question, order: (part.exercise + 1) * 1000 + n, exerciseHeading: exercise.heading, exerciseNumber: sanitize.text(item.ref, 40), checkNote: "" };
    });
    const expected = part.refs.length;
    if (questions.length !== expected) {
      questions.forEach(q => q.warnings.push(`${exercise.heading} Q${part.refs[0]}–Q${part.refs[part.refs.length - 1]}: the chapter map listed ${expected} questions, this copy has ${questions.length}.`));
    }
    await writeQuestions(jobId, questions);
    update["counts.exercise"] = FieldValue.increment(questions.length);
  } else if (phase === "verify") {
    const result = await generator.verifyExercises(ctx);
    usage = result.usage;
    const items = result.parsed.items.map(item => ({ exercise: sanitize.text(item.exercise, 80), ref: sanitize.text(item.ref, 40), text: sanitize.text(item.text) }));
    const mismatches = verify.compare(set1ForCompare(await loadQuestions(jobId)), items, []);
    update.verification = { ran: true, items, accepted: [], mismatches };
  } else if (phase === "pool") {
    const part = data.plan.poolParts[index];
    const topics = [data.plan.topics[part.topic]];
    const avoid = part.part === 0 ? [] : (await loadQuestions(jobId))
      .filter(q => q.section === "pro" && q.topic === topics[0].name)
      .map(q => sanitize.text(q.question, 200));
    const result = await generator.poolForTopics(ctx, topics, part.count, avoid);
    usage = result.usage;
    const questions = result.parsed.questions.map((item, n) => {
      const id = `${chapter.id}-p${index + 1}-${n + 1}`;
      const choice = item.type === "mcq" || item.type === "assertion_reason";
      const { question } = sanitize.question({ ...item, options: choice ? item.options : [] }, {
        id, section: "pro", marks: MARKS[item.type], topic: topics[0].name
      });
      return { ...question, marks: MARKS[item.type] ?? question.marks, order: 100000 + (index + 1) * 1000 + n, exerciseHeading: "", exerciseNumber: "", checkNote: "" };
    });
    await writeQuestions(jobId, questions);
    update["counts.pool"] = FieldValue.increment(questions.length);
  } else if (phase === "check") {
    const all = await loadQuestions(jobId);
    if (index === 0 && !data.checkBatches) {
      data.checkBatches = Math.max(1, Math.ceil(all.length / CHECK_BATCH));
      update.checkBatches = data.checkBatches;
    }
    const slice = all.slice(index * CHECK_BATCH, (index + 1) * CHECK_BATCH);
    if (slice.length) {
      const result = await generator.checkAnswers(ctx, slice);
      usage = result.usage;
      const byId = new Map(result.parsed.results.map(r => [r.id, r]));
      const batch = getFirestore().batch();
      for (const q of slice) {
        const verdict = byId.get(q.id);
        const note = !verdict ? "The answer check skipped this question." : verdict.agrees ? "" : sanitize.text(verdict.note, 1000);
        batch.update(questionsRef(jobId).doc(q.id), { checkNote: note });
      }
      await batch.commit();
    }
  }

  const step = nextStep({ ...data, ...update, plan: update.plan || data.plan }, phase, index);
  const done = step.phase === "done";
  await ref.update({
    ...update,
    step,
    status: done ? "awaiting_review" : "generating",
    progress: progressText({ ...data, ...update, plan: update.plan || data.plan }, step),
    usage: generator.addUsage(data.usage || {}, usage),
    updatedAt: FieldValue.serverTimestamp()
  });
  if (!done) await enqueue({ jobId, ...step });
}

/**
 * Cloud Tasks handler. task = { jobId, phase, index }. Stale or duplicate deliveries are ignored.
 * Errors are rethrown (so Cloud Tasks retries) until the last attempt, which marks the job failed.
 */
async function runTask(task, { apiKey, retryCount = 0 } = {}) {
  const ref = jobRef(String(task.jobId || ""));
  const snapshot = await ref.get();
  if (!snapshot.exists) return;
  const data = snapshot.data();
  if (!["queued", "generating"].includes(data.status)) return;
  if (data.step?.phase !== task.phase || data.step?.index !== task.index) return;
  try {
    if (data.status === "queued") await ref.update({ status: "generating", progress: progressText(data, data.step) });
    const chapter = catalog.requireChapter(data.chapterId);
    const pdf = await storage().download(chapter.storagePath);
    await runPart(snapshot.id, task.phase, task.index, { apiKey, chapter, pdfBase64: Buffer.from(pdf).toString("base64") });
  } catch (error) {
    if (retryCount + 1 < MAX_ATTEMPTS) throw error;
    await ref.update({
      status: "failed",
      error: `${progressText(data, data.step)} failed: ${String(error.message || error).slice(0, 300)}`,
      updatedAt: FieldValue.serverTimestamp()
    });
  }
}

module.exports = {
  MAX_ATTEMPTS,
  setEnqueueForTests,
  startJob,
  listJobs,
  getJob,
  saveQuestion,
  deleteQuestion,
  addExerciseQuestion,
  acceptMismatch,
  publish,
  retry,
  runTask,
  nextStep,
  planParts
};
