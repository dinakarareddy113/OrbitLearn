"use strict";

// Cloud Storage for textbook PDFs, plus chunked Firestore storage for published question lists
// (a Firestore document holds at most 1 MiB, and a chapter with figures can exceed that).

const { getStorage } = require("firebase-admin/storage");
const { getFirestore } = require("firebase-admin/firestore");

const MAX_PDF_BYTES = 25 * 1024 * 1024;
const CHUNK_BYTES = 700 * 1024;

let storageOverride = null;

/** Tests swap in an in-memory store with the same four methods. */
function setStorageForTests(adapter) {
  storageOverride = adapter;
}

const cloudStorage = {
  async save(path, buffer) {
    await getStorage().bucket().file(path).save(buffer, {
      contentType: "application/pdf",
      resumable: false,
      metadata: { cacheControl: "private, max-age=0" }
    });
  },
  async download(path) {
    const [buffer] = await getStorage().bucket().file(path).download();
    return buffer;
  },
  async exists(path) {
    const [found] = await getStorage().bucket().file(path).exists();
    return found;
  },
  async signedUrl(path) {
    const [url] = await getStorage().bucket().file(path).getSignedUrl({
      action: "read",
      expires: Date.now() + 15 * 60 * 1000
    });
    return url;
  }
};

function storage() {
  return storageOverride || cloudStorage;
}

function isPdf(buffer) {
  return buffer.length > 4 && buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}

function chunk(questions) {
  const chunks = [];
  let current = [];
  let size = 0;
  for (const question of questions) {
    const bytes = Buffer.byteLength(JSON.stringify(question));
    if (current.length && size + bytes > CHUNK_BYTES) {
      chunks.push(current);
      current = [];
      size = 0;
    }
    current.push(question);
    size += bytes;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

/** Replaces collection/{id} and its chunks subcollection with the given questions. */
async function writeChunked(collection, id, meta, questions) {
  const db = getFirestore();
  const ref = db.collection(collection).doc(id);
  const old = await ref.collection("chunks").listDocuments();
  const parts = chunk(questions);
  const batch = db.batch();
  old.forEach(doc => batch.delete(doc));
  parts.forEach((items, index) => batch.set(ref.collection("chunks").doc(String(index).padStart(3, "0")), { index, questions: items }));
  batch.set(ref, { ...meta, questionCount: questions.length, chunkCount: parts.length });
  await batch.commit();
}

async function readChunked(collection, id) {
  const ref = getFirestore().collection(collection).doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) return null;
  const chunks = await ref.collection("chunks").orderBy("index").get();
  return { meta: snapshot.data(), questions: chunks.docs.flatMap(doc => doc.data().questions || []) };
}

module.exports = { storage, setStorageForTests, isPdf, MAX_PDF_BYTES, writeChunked, readChunked, chunk };
