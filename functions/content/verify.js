"use strict";

// Set 1 must match the textbook's exercise sections exactly. A second, independent read of the PDF
// (generator.verifyExercises) lists every exercise question; this compares that list with the draft
// Set 1 and reports every difference. Publishing is blocked until each one is fixed or accepted.
// No AI here: it reruns for free every time the admin edits a question.

function normHeading(text) {
  const value = String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
  const number = value.match(/(\d+(?:\.\d+)?)/);
  return number ? `exercise ${number[1]}` : value.replace(/[^a-z]/g, "") || "exercises";
}

function normRef(text) {
  return String(text || "").toLowerCase().replace(/^q(?:uestion)?\.?\s*/, "").replace(/[\s.]/g, "").replace(/[[\]{}]/g, "");
}

function words(text) {
  return String(text || "").toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);
}

/** Share of the verified wording found in the draft (0..1), order-insensitive. */
function similarity(expected, found) {
  const want = words(expected);
  if (!want.length) return 1;
  const have = new Map();
  for (const word of words(found)) have.set(word, (have.get(word) || 0) + 1);
  let hits = 0;
  for (const word of want) {
    const left = have.get(word) || 0;
    if (left > 0) {
      hits += 1;
      have.set(word, left - 1);
    }
  }
  return hits / want.length;
}

const WORDING_THRESHOLD = 0.8;

function keyOf(heading, ref) {
  return `${normHeading(heading)}|${normRef(ref)}`;
}

/**
 * set1: [{ id, exerciseHeading, exerciseNumber, question }] in draft order.
 * verified: [{ exercise, ref, text }] from the independent read.
 * accepted: keys of mismatches the admin has checked against the PDF and accepted.
 * Returns mismatches: [{ key, kind, exercise, ref, expected, found, questionId, accepted }].
 */
function compare(set1, verified, accepted = []) {
  const acceptedSet = new Set(accepted);
  const mismatches = [];
  const draftByKey = new Map();
  for (const q of set1) {
    const key = keyOf(q.exerciseHeading, q.exerciseNumber);
    if (draftByKey.has(key)) {
      mismatches.push({ kind: "duplicate", exercise: q.exerciseHeading, ref: q.exerciseNumber, expected: "", found: q.question, questionId: q.id, key: `duplicate|${key}|${q.id}` });
    } else {
      draftByKey.set(key, q);
    }
  }
  const verifiedKeys = new Set();
  const verifiedOrder = [];
  for (const item of verified) {
    const key = keyOf(item.exercise, item.ref);
    if (verifiedKeys.has(key)) continue;
    verifiedKeys.add(key);
    verifiedOrder.push(key);
    const draft = draftByKey.get(key);
    if (!draft) {
      mismatches.push({ kind: "missing", exercise: item.exercise, ref: item.ref, expected: item.text, found: "", questionId: "", key: `missing|${key}` });
      continue;
    }
    if (similarity(item.text, draft.question) < WORDING_THRESHOLD) {
      mismatches.push({ kind: "wording", exercise: item.exercise, ref: item.ref, expected: item.text, found: draft.question, questionId: draft.id, key: `wording|${key}` });
    }
  }
  for (const [key, q] of draftByKey) {
    if (!verifiedKeys.has(key)) {
      mismatches.push({ kind: "extra", exercise: q.exerciseHeading, ref: q.exerciseNumber, expected: "", found: q.question, questionId: q.id, key: `extra|${key}` });
    }
  }
  // Order: the draft's questions that the PDF also lists must appear in the PDF's order.
  const position = new Map(verifiedOrder.map((key, index) => [key, index]));
  let last = -1;
  for (const q of set1) {
    const key = keyOf(q.exerciseHeading, q.exerciseNumber);
    if (!position.has(key) || draftByKey.get(key) !== q) continue;
    const at = position.get(key);
    if (at < last) {
      mismatches.push({ kind: "order", exercise: q.exerciseHeading, ref: q.exerciseNumber, expected: "", found: q.question, questionId: q.id, key: `order|${key}` });
    } else {
      last = at;
    }
  }
  return mismatches.map(item => ({ ...item, accepted: acceptedSet.has(item.key) }));
}

function blocking(mismatches) {
  return (mismatches || []).filter(item => !item.accepted);
}

module.exports = { compare, blocking, similarity, normHeading, normRef, keyOf };
