'use strict';

/**
 * Uploads NCERT Class 10 chapter PDFs to Cloud Storage, where the question generator reads them.
 * Name each file after its chapter, as `--list` prints, e.g.
 *   mathematics-ch4.pdf, science-ch2.pdf, history-ch1.pdf, geography-ch3.pdf,
 *   political-science-ch2.pdf, economics-ch4.pdf
 * Files in sub-folders are found too. Unrecognised names are reported and skipped.
 *
 * Usage (from the repo root, after `npm install` in functions/; uses
 * `gcloud auth application-default login` or GOOGLE_APPLICATION_CREDENTIALS):
 *   node scripts/upload-textbooks.js --list
 *   node scripts/upload-textbooks.js --project first-project-6f4ed --dir "D:/NCERT/Class 10" [--bucket <name>] [--dry-run]
 * The bucket defaults to <project>.firebasestorage.app.
 */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const { initializeApp } = require(path.join(root, 'functions', 'node_modules', 'firebase-admin', 'lib', 'app'));
const { getStorage } = require(path.join(root, 'functions', 'node_modules', 'firebase-admin', 'lib', 'storage'));
const { CHAPTERS } = require(path.join(root, 'functions', 'content', 'catalog'));

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

function fileNameFor(chapter) {
  return `${chapter.book}-ch${chapter.number}.pdf`;
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return entry.name.toLowerCase().endsWith('.pdf') ? [full] : [];
  });
}

async function main() {
  if (process.argv.includes('--list')) {
    for (const chapter of CHAPTERS) console.log(`${fileNameFor(chapter).padEnd(28)} ${chapter.subject} – ${chapter.title}`);
    return;
  }
  const projectId = argValue('--project');
  const dir = argValue('--dir');
  if (!projectId || !dir) throw new Error('Pass --project <firebase project id> and --dir <folder of chapter PDFs>.');
  const dryRun = process.argv.includes('--dry-run');
  const bucketName = argValue('--bucket') || `${projectId}.firebasestorage.app`;

  const byName = new Map(CHAPTERS.map(chapter => [fileNameFor(chapter), chapter]));
  const found = walk(dir);
  const matched = [];
  for (const file of found) {
    const chapter = byName.get(path.basename(file).toLowerCase());
    if (!chapter) console.log(`skip  ${file} (name doesn't match a chapter; see --list)`);
    else matched.push({ file, chapter });
  }
  const bucket = getStorage(initializeApp({ projectId, storageBucket: bucketName })).bucket();
  for (const { file, chapter } of matched) {
    const buffer = fs.readFileSync(file);
    if (buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      console.log(`skip  ${file} (not a PDF)`);
      continue;
    }
    console.log(`${dryRun ? 'would upload' : 'upload'}  ${path.basename(file)} → gs://${bucketName}/${chapter.storagePath} (${(buffer.length / 1048576).toFixed(1)} MB)`);
    if (!dryRun) {
      await bucket.file(chapter.storagePath).save(buffer, { contentType: 'application/pdf', resumable: buffer.length > 8 * 1048576 });
    }
  }
  const missing = CHAPTERS.filter(chapter => !matched.some(m => m.chapter.id === chapter.id));
  console.log(`\n${matched.length} matched, ${missing.length} chapters still without a PDF in this folder.`);
}

main().catch(error => {
  console.error(error.message || error);
  process.exit(1);
});
