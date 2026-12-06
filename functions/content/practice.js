"use strict";

// What students read. Nothing here calls Claude: Set 1 and the Pro pool were generated once by an
// admin, so a student opening a chapter or drawing a new set costs no AI usage.
//   Set 1 (free):  questionBanks/{chapterId}
//   Pro pool:      premiumQuestionPools/{chapterId}, handed out 15 at a time, never repeating,
//                  recorded in practiceProgress/{uid}/chapters/{chapterId}

const crypto = require("node:crypto");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const catalog = require("./catalog");
const { readChunked } = require("./store");

const SET_SIZE = 15;

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function progressRef(uid, chapterId) {
  return getFirestore().collection("practiceProgress").doc(uid).collection("chapters").doc(chapterId);
}

/** Chapters with what's published, for the chapter list. Pool contents stay hidden; only its size shows. */
async function chapterList() {
  const db = getFirestore();
  const [banks, pools] = await Promise.all([
    db.collection("questionBanks").select("version", "questionCount").get(),
    db.collection("premiumQuestionPools").select("version", "questionCount").get()
  ]);
  const bankMeta = new Map(banks.docs.map(doc => [doc.id, doc.data()]));
  const poolMeta = new Map(pools.docs.map(doc => [doc.id, doc.data()]));
  return catalog.CHAPTERS.map(chapter => {
    const bank = bankMeta.get(chapter.id);
    const pool = poolMeta.get(chapter.id);
    return {
      id: chapter.id,
      subject: chapter.subject,
      book: chapter.book,
      bookTitle: chapter.bookTitle,
      number: chapter.number,
      name: chapter.name,
      published: Boolean(bank),
      exerciseCount: bank?.questionCount || 0,
      version: bank?.version || null,
      proQuestionCount: pool?.questionCount || 0,
      proSetCount: Math.ceil((pool?.questionCount || 0) / SET_SIZE)
    };
  });
}

async function getBank(chapterId) {
  const chapter = catalog.requireChapter(chapterId);
  const bank = await readChunked("questionBanks", chapter.id);
  if (!bank) throw httpError(404, "This chapter's questions aren't published yet.");
  return {
    id: chapter.id,
    chapterId: chapter.id,
    grade: chapter.grade,
    subject: chapter.subject,
    chapterNumber: chapter.number,
    chapterName: chapter.name,
    version: bank.meta.version,
    questions: bank.questions
  };
}

function shuffle(list, seed) {
  const out = [...list];
  let state = crypto.createHash("sha256").update(seed).digest().readUInt32BE(0) || 1;
  for (let i = out.length - 1; i > 0; i -= 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const j = state % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Picks up to `size` questions, taking turns across question types so every set is mixed. */
function pickBalanced(available, size, seed) {
  const byType = new Map();
  for (const q of shuffle(available, seed)) {
    const type = q.type || "other";
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type).push(q);
  }
  const queues = [...byType.values()].sort((a, b) => b.length - a.length);
  const picked = [];
  while (picked.length < size && queues.some(queue => queue.length)) {
    for (const queue of queues) {
      if (picked.length >= size) break;
      if (queue.length) picked.push(queue.shift());
    }
  }
  return picked;
}

function setView(chapter, set, questionsById) {
  return {
    chapterId: chapter.id,
    chapterName: chapter.name,
    subject: chapter.subject,
    number: set.number,
    createdAt: set.createdAt,
    questions: set.questionIds.map(id => questionsById.get(id)).filter(Boolean)
  };
}

async function loadPool(chapter) {
  const pool = await readChunked("premiumQuestionPools", chapter.id);
  if (!pool || !pool.questions.length) throw httpError(404, "Pro practice for this chapter isn't published yet.");
  return pool;
}

/** Hands out the next 15 unseen questions. Returns { set, remaining, complete }. */
async function drawSet(uid, chapterId) {
  const chapter = catalog.requireChapter(chapterId);
  const pool = await loadPool(chapter);
  const questionsById = new Map(pool.questions.map(q => [q.id, q]));
  const ref = progressRef(uid, chapter.id);
  return getFirestore().runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const progress = snapshot.exists ? snapshot.data() : { sets: [] };
    const sets = Array.isArray(progress.sets) ? progress.sets : [];
    const seen = new Set(sets.flatMap(set => set.questionIds));
    const available = pool.questions.filter(q => !seen.has(q.id));
    if (!available.length) {
      return { set: null, remaining: 0, complete: true, setCount: sets.length };
    }
    const picked = pickBalanced(available, SET_SIZE, `${uid}:${chapter.id}:${sets.length}`);
    const set = { number: sets.length + 1, questionIds: picked.map(q => q.id), createdAt: new Date().toISOString(), poolVersion: pool.meta.version };
    transaction.set(ref, { chapterId: chapter.id, sets: FieldValue.arrayUnion(set), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    const remaining = available.length - picked.length;
    return { set: setView(chapter, set, questionsById), remaining, complete: remaining === 0, setCount: sets.length + 1 };
  });
}

/** The student's earlier sets for a chapter, to practise again. */
async function listSets(uid, chapterId) {
  const chapter = catalog.requireChapter(chapterId);
  const snapshot = await progressRef(uid, chapter.id).get();
  const sets = snapshot.exists ? (snapshot.data().sets || []) : [];
  const pool = await readChunked("premiumQuestionPools", chapter.id);
  const questions = pool?.questions || [];
  const questionsById = new Map(questions.map(q => [q.id, q]));
  const seen = new Set(sets.flatMap(set => set.questionIds));
  const remaining = questions.filter(q => !seen.has(q.id)).length;
  return {
    chapterId: chapter.id,
    poolSize: questions.length,
    remaining,
    complete: questions.length > 0 && remaining === 0,
    sets: sets.map(set => setView(chapter, set, questionsById))
  };
}

module.exports = { SET_SIZE, chapterList, getBank, drawSet, listSets, pickBalanced };
