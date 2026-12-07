"use strict";

// The only place OrbitLearn calls Claude. It runs once per chapter, when an admin presses
// "Generate"; students never reach this code, so studying costs nothing.
//
// Every call sends the chapter PDF as a cached document block, so after the first call each
// later call reads the PDF from the prompt cache at about a tenth of the price.

const Anthropic = require("@anthropic-ai/sdk");
const { betaZodOutputFormat } = require("@anthropic-ai/sdk/helpers/beta/zod");
const schemas = require("./schemas");

const MODEL = "claude-opus-5-5";
// Server-side refusal fallback: if the primary model declines, the API retries the request on a
// fallback model chosen by Anthropic, with the same structured output format.
const BETAS = ["server-side-fallback-2026-07-01"];

let clientOverride = null;

/** Tests inject a fake client with the same `beta.messages.stream()` surface. */
function setClientForTests(client) {
  clientOverride = client;
}

function client(apiKey) {
  if (clientOverride) return clientOverride;
  if (!apiKey) throw Object.assign(new Error("ANTHROPIC_API_KEY is not set."), { status: 503 });
  return new Anthropic({ apiKey, maxRetries: 4 });
}

const SYSTEM = [
  "You build study material for Class 10 CBSE board exam students in India, from the NCERT textbook chapter attached as a PDF.",
  "Use only the attached chapter and the CBSE Class 10 syllabus. Write in clear, simple English a 15-year-old can follow.",
  "Write mathematics in plain text a phone can show: use ×, ÷, √, ², ³, ≤, ≥, ≠, π, θ and fractions like 3/4. No LaTeX.",
  "Never invent textbook content. If something in the PDF is unreadable, say so in the relevant field instead of guessing."
].join("\n");

function pdfBlock(pdfBase64, title) {
  return {
    type: "document",
    source: { type: "base64", media_type: "application/pdf", data: pdfBase64 },
    title,
    cache_control: { type: "ephemeral" }
  };
}

/**
 * One structured call. Returns { parsed, usage, model }.
 * Throws if the response was cut off or refused even after fallback.
 */
async function call({ apiKey, pdfBase64, chapter, schema, instructions, maxTokens = 32000, effort = "high" }) {
  const stream = client(apiKey).beta.messages.stream({
    model: MODEL,
    max_tokens: maxTokens,
    betas: BETAS,
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort, format: betaZodOutputFormat(schema) },
    system: SYSTEM,
    messages: [{
      role: "user",
      content: [
        pdfBlock(pdfBase64, `NCERT Class 10 ${chapter.subject} – ${chapter.title}`),
        { type: "text", text: instructions }
      ]
    }]
  });
  const message = await stream.finalMessage();
  if (message.stop_reason === "max_tokens") throw new Error("The answer was too long and got cut off.");
  if (message.stop_reason === "refusal" || !message.parsed_output) {
    throw new Error("Claude could not produce this part from the PDF.");
  }
  return { parsed: message.parsed_output, usage: message.usage || {}, model: message.model || MODEL };
}

function mapChapter(ctx) {
  return call({
    ...ctx,
    schema: schemas.ChapterMapSchema,
    maxTokens: 16000,
    effort: "medium",
    instructions: [
      `This is "${ctx.chapter.title}" from the NCERT Class 10 ${ctx.chapter.bookTitle} textbook.`,
      "1. List every end-of-section and end-of-chapter EXERCISE block, in the order printed (for example 'EXERCISE 4.1', 'EXERCISE 4.2', or a single 'Exercises' block at the end of a chapter).",
      "   Only blocks the book titles as an exercise. Do not include worked examples, in-text 'Questions' boxes, activities or 'Optional' exercises.",
      "   For each block, list every question number in order, with each sub-part as its own entry, e.g. '1', '2(i)', '2(ii)'.",
      "2. List the chapter's main sections or topics, in order, with a one-sentence summary of each.",
      "   For each, set questionCount to how many distinct CBSE board-exam practice questions its content genuinely supports:",
      "   one for every separate definition, fact, law, formula, process, reaction, diagram, method or problem type it teaches, plus harder questions that combine them.",
      "   Base it only on how much the section contains: a short section may support 5, a long one 60 or more. Do not pad and do not cut."
    ].join("\n")
  });
}

/** Copies an exercise block, or part of it when `refs` lists only some of its questions. */
function transcribeExercise(ctx, exercise, refs = exercise.questionRefs) {
  const part = refs.length < exercise.questionRefs.length;
  return call({
    ...ctx,
    schema: schemas.ExerciseSetSchema,
    maxTokens: 64000,
    instructions: [
      part
        ? `Transcribe only these questions from the block "${exercise.heading}", exactly as printed and in this order: ${refs.join(", ")}. Leave out the block's other questions.`
        : `Transcribe the block "${exercise.heading}" from this chapter, exactly as printed.`,
      part ? "" : `It should contain these questions, in this order: ${refs.join(", ")}.`,
      "Rules:",
      "- Include every question and every sub-part, in printed order. Do not skip, merge, reorder, summarise or add any question.",
      "- Copy the question wording exactly. When sub-parts share a stem (e.g. 'Find the roots of the following:'), put the stem in front of each sub-part's text so it reads on its own.",
      "- isMultipleChoice is true only when the book prints answer options. Then copy the options in order (exactly 4) and set correct to the right letter.",
      "- Give a full worked solution a student could copy into the board exam, one step per entry, then the final answer.",
      "- If the question uses a table, copy it into `table`. If it depends on a figure, set figureNote to its label and draw a simple, accurate SVG of it in diagramSvg (no text outside the figure, no scripts, no links)."
    ].filter(Boolean).join("\n")
  });
}

function verifyExercises(ctx) {
  return call({
    ...ctx,
    schema: schemas.VerificationSchema,
    maxTokens: 48000,
    effort: "high",
    instructions: [
      "Read this chapter's EXERCISE blocks yourself and list every question, independently of any earlier list.",
      "For each question and each sub-part give the exercise heading as printed, the number (e.g. '3(ii)') and the question text exactly as printed.",
      "Only exercise blocks titled as such: no examples, in-text questions, activities or optional exercises."
    ].join("\n")
  });
}

const POOL_MIX = "about 30% mcq, 15% assertion_reason, 20% very_short, 15% short, 10% long, 10% case_based";

/**
 * Writes `count` new questions for the given sections. `avoid` lists questions already written
 * for them (when a large section is done in several parts), so no idea is asked twice.
 */
function poolForTopics(ctx, topics, count, avoid = []) {
  return call({
    ...ctx,
    schema: schemas.PoolBatchSchema,
    maxTokens: 64000,
    instructions: [
      `Write ${count} new CBSE board-exam practice questions for this chapter, covering these sections evenly:`,
      ...topics.map(topic => `- ${topic.name}: ${topic.summary}`),
      ...(avoid.length ? ["These questions already exist for this section. Test different ideas or different angles, never the same question again:", ...avoid.map(q => `- ${q}`)] : []),
      `Mix of types: ${POOL_MIX}.`,
      "Types and marks follow the CBSE Class 10 sample paper pattern: mcq (1), assertion_reason (1), very_short (2), short (3), long (5), case_based (4).",
      "assertion_reason uses the standard 4 CBSE options: (A) both true and R explains A; (B) both true but R does not explain A; (C) A true, R false; (D) A false, R true.",
      "Each case_based question has a short passage or data and 3–4 sub-questions inside the question text.",
      "Do not copy textbook exercise questions or worked examples; test the same ideas in new ways.",
      "Every question must be answerable from this chapter. Give a full worked solution and a final answer for each.",
      "Spread difficulty: some direct, most medium, a few that make strong students think."
    ].join("\n")
  });
}

function checkAnswers(ctx, questions) {
  const list = questions.map(q => ({
    id: q.id,
    question: q.question,
    options: q.options,
    correct: q.correct,
    finalAnswer: q.finalAnswer,
    solution: q.solutionSteps
  }));
  return call({
    ...ctx,
    schema: schemas.AnswerCheckSchema,
    maxTokens: 32000,
    effort: "high",
    instructions: [
      "Check each question's answer below. Solve it yourself first, then compare.",
      "agrees is false if the final answer, the chosen option, or any step is wrong, or the question cannot be answered from the chapter. Then say briefly what is wrong and give the correct answer.",
      "Return one result per id.",
      JSON.stringify(list)
    ].join("\n")
  });
}

/** Per-token prices (USD) for a rough cost line in the admin view. */
// Claude Opus 5.5: $4 / $20 per million tokens; 5-minute cache writes 1.25x, cache reads $0.20.
const PRICE = { input: 4 / 1e6, output: 20 / 1e6, cacheWrite: 5 / 1e6, cacheRead: 0.2 / 1e6 };

function addUsage(total, usage) {
  const next = { ...total };
  next.inputTokens = (next.inputTokens || 0) + (usage.input_tokens || 0);
  next.outputTokens = (next.outputTokens || 0) + (usage.output_tokens || 0);
  next.cacheWriteTokens = (next.cacheWriteTokens || 0) + (usage.cache_creation_input_tokens || 0);
  next.cacheReadTokens = (next.cacheReadTokens || 0) + (usage.cache_read_input_tokens || 0);
  next.estimatedUsd = Number((
    next.inputTokens * PRICE.input + next.outputTokens * PRICE.output
    + next.cacheWriteTokens * PRICE.cacheWrite + next.cacheReadTokens * PRICE.cacheRead
  ).toFixed(4));
  return next;
}

module.exports = {
  MODEL,
  setClientForTests,
  mapChapter,
  transcribeExercise,
  verifyExercises,
  poolForTopics,
  checkAnswers,
  addUsage
};
