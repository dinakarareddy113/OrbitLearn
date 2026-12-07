'use strict';

/**
 * Trial run of the real question generator on one chapter PDF, without deploying anything.
 * It runs the same steps as an admin Build (map → copy exercises → verify against the PDF →
 * the Pro pool, sized by the chapter itself → answer check) and writes everything to a JSON file, plus a summary
 * with the real cost from the API's usage numbers. Nothing is saved to Firebase.
 *
 * Run it in your own terminal (so the key stays out of chats and logs):
 *   PowerShell:  $env:ANTHROPIC_API_KEY = "<your key>"
 *                node scripts/try-generate.js --chapter cbse-10-science-ch2 --pdf "path/to/chapter.pdf"
 * Options: --pool 25 (a cheaper trial: stop the Pro pool after 25 questions; default is the whole
 *          pool the chapter supports, exactly as an admin build would make it), --out trial-<chapter>.json
 */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const catalog = require(path.join(root, 'functions', 'content', 'catalog'));
const generator = require(path.join(root, 'functions', 'content', 'generator'));
const sanitize = require(path.join(root, 'functions', 'content', 'sanitize'));
const verify = require(path.join(root, 'functions', 'content', 'verify'));
const { planParts } = require(path.join(root, 'functions', 'content', 'jobs'));
const { MARKS } = require(path.join(root, 'functions', 'content', 'schemas'));

function argValue(name, fallback = null) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

async function step(label, fn, totals) {
  const started = Date.now();
  process.stdout.write(`${label} … `);
  const result = await fn();
  totals.usage = generator.addUsage(totals.usage, result.usage);
  console.log(`done in ${Math.round((Date.now() - started) / 1000)}s (total so far $${totals.usage.estimatedUsd.toFixed(2)})`);
  return result.parsed;
}

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('Set ANTHROPIC_API_KEY in this terminal first.');
  const chapter = catalog.requireChapter(argValue('--chapter'));
  const pdfPath = argValue('--pdf');
  if (!pdfPath || !fs.existsSync(pdfPath)) throw new Error('Pass --pdf <path to the chapter PDF>.');
  const pdf = fs.readFileSync(pdfPath);
  if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('That file is not a PDF.');
  const poolCap = argValue('--pool') === null ? Infinity : Math.max(0, Number(argValue('--pool')) || 0);
  const out = argValue('--out', path.join(root, `trial-${chapter.id}.json`));
  const ctx = { apiKey, chapter, pdfBase64: pdf.toString('base64') };
  const totals = { usage: {} };
  console.log(`${chapter.subject} · ${chapter.title} · ${(pdf.length / 1048576).toFixed(1)} MB\n`);

  const map = await step('Reading the chapter', () => generator.mapChapter(ctx), totals);
  const topics = map.topics.map(t => ({ ...t, questionCount: Math.max(0, Math.round(Number(t.questionCount) || 0)) }));
  const plan = planParts(map.exercises, topics);
  console.log(`  exercises: ${map.exercises.map(e => `${e.heading} (${e.questionRefs.length})`).join(', ') || 'none found'}`);
  console.log(`  Pro pool the chapter supports: ${plan.poolSize} (${topics.map(t => `${t.name} ${t.questionCount}`).join(', ')})`);

  const set1 = [];
  for (const part of plan.exerciseParts) {
    const exercise = map.exercises[part.exercise];
    const label = `Copying ${exercise.heading} Q${part.refs[0]}–Q${part.refs[part.refs.length - 1]}`;
    const parsed = await step(label, () => generator.transcribeExercise(ctx, exercise, part.refs), totals);
    parsed.questions.forEach((item, i) => {
      const { question } = sanitize.question({ ...item, options: item.isMultipleChoice ? item.options : [], type: item.isMultipleChoice ? 'mcq' : 'exercise' },
        { id: `ex${part.exercise + 1}-${part.start + i + 1}`, section: 'exercise', exerciseRef: `${exercise.heading} Q${item.ref}` });
      set1.push({ ...question, exerciseHeading: exercise.heading, exerciseNumber: item.ref });
    });
  }

  const verified = await step('Checking Set 1 against the PDF', () => generator.verifyExercises(ctx), totals);
  const mismatches = verify.compare(set1.map(q => ({ id: q.id, exerciseHeading: q.exerciseHeading, exerciseNumber: q.exerciseNumber, question: q.question })), verified.items);

  const pool = [];
  for (const [index, part] of plan.poolParts.entries()) {
    const count = Math.min(part.count, poolCap - pool.length);
    if (count <= 0) break;
    const topic = topics[part.topic];
    const avoid = pool.filter(q => q.topic === topic.name).map(q => sanitize.text(q.question, 200));
    const parsed = await step(`Writing ${count} Pro questions on ${topic.name}`, () => generator.poolForTopics(ctx, [topic], count, avoid), totals);
    parsed.questions.forEach((item, n) => {
      const choice = item.type === 'mcq' || item.type === 'assertion_reason';
      const { question } = sanitize.question({ ...item, options: choice ? item.options : [] }, { id: `p${index + 1}-${n + 1}`, section: 'pro', marks: MARKS[item.type], topic: topic.name });
      pool.push(question);
    });
  }

  const all = [...set1, ...pool];
  const flagged = [];
  for (let i = 0; i < all.length; i += 25) {
    const parsed = await step(`Checking answers ${i + 1}–${Math.min(i + 25, all.length)}`, () => generator.checkAnswers(ctx, all.slice(i, i + 25)), totals);
    parsed.results.filter(r => !r.agrees).forEach(r => flagged.push(r));
  }

  fs.writeFileSync(out, JSON.stringify({ chapter, map, plan, set1, verification: { items: verified.items, mismatches }, pool, flagged, usage: totals.usage }, null, 2));
  console.log(`\nSet 1: ${set1.length} questions · differences from the PDF: ${mismatches.length} · Pro: ${pool.length} of ${plan.poolSize} · answers flagged: ${flagged.length}`);
  for (const m of mismatches) console.log(`  ${m.kind}: ${m.exercise} Q${m.ref}`);
  console.log(`Cost: $${totals.usage.estimatedUsd.toFixed(2)} (input ${totals.usage.inputTokens}, output ${totals.usage.outputTokens}, cache read ${totals.usage.cacheReadTokens}, cache write ${totals.usage.cacheWriteTokens} tokens)`);
  console.log(`Saved: ${out}`);
}

main().catch(error => {
  console.error(`\n${error.message || error}`);
  process.exit(1);
});
