'use strict';

/**
 * Publishes OrbitLearn Pro content from content/premium/*.json to Firestore:
 *   premiumPastPapers/{paperId}        one past paper with its questions and solutions
 *   premiumImportantSets/{setId}       Pro "Important" questions for one chapter (setId: mathematics-ch1)
 * Documents no longer present in the JSON files are deleted, so the JSON is the source of truth.
 * firestore.rules lets only students with an active Pro status read these collections.
 *
 * Usage (from the repo root, after `npm install` in functions/):
 *   node scripts/upload-premium-content.js --project first-project-6f4ed           # live project (uses `gcloud auth application-default login`
 *                                                                                  #  or GOOGLE_APPLICATION_CREDENTIALS)
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/upload-premium-content.js --project demo-orbitlearn
 *   add --dry-run to only print what would change.
 */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const { initializeApp } = require(path.join(root, 'functions', 'node_modules', 'firebase-admin', 'lib', 'app'));
const { getFirestore, FieldValue } = require(path.join(root, 'functions', 'node_modules', 'firebase-admin', 'lib', 'firestore'));

function importantSetId(subject, chapterNumber) {
  return `${String(subject).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-ch${chapterNumber}`;
}

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

async function sync(db, collection, docs, dryRun) {
  const existing = await db.collection(collection).listDocuments();
  const keep = new Set(docs.map(d => d.id));
  const stale = existing.filter(ref => !keep.has(ref.id));
  console.log(`${collection}: ${docs.length} to write, ${stale.length} stale to delete${dryRun ? ' (dry run)' : ''}`);
  if (dryRun) return;
  for (let i = 0; i < docs.length; i += 400) {
    const batch = db.batch();
    docs.slice(i, i + 400).forEach(({ id, data }) => batch.set(db.collection(collection).doc(id), { ...data, updatedAt: FieldValue.serverTimestamp() }));
    await batch.commit();
  }
  for (const ref of stale) await ref.delete();
}

async function main() {
  const projectId = argValue('--project');
  if (!projectId) throw new Error('Pass --project <firebase project id>.');
  const dryRun = process.argv.includes('--dry-run');
  if (!process.env.FIRESTORE_EMULATOR_HOST && projectId.startsWith('demo-')) {
    throw new Error('demo- projects only exist in the emulator: set FIRESTORE_EMULATOR_HOST.');
  }
  console.log(`Target: ${process.env.FIRESTORE_EMULATOR_HOST ? `emulator ${process.env.FIRESTORE_EMULATOR_HOST}` : 'LIVE Firestore'} / ${projectId}`);

  const read = name => JSON.parse(fs.readFileSync(path.join(root, 'content', 'premium', name), 'utf8'));
  const papers = read('past-papers.json').map(paper => ({ id: paper.id, data: paper }));
  const sets = read('important-questions.json').map(set => ({ id: importantSetId(set.subject, set.chapterNumber), data: set }));

  const db = getFirestore(initializeApp({ projectId }));
  await sync(db, 'premiumPastPapers', papers, dryRun);
  await sync(db, 'premiumImportantSets', sets, dryRun);
  console.log('Done.');
}

main().catch(error => {
  console.error(error.message);
  process.exit(1);
});
