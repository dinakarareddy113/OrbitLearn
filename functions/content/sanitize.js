"use strict";

// Generated content is stored and later shown to every student, so it is cleaned on the server.
// Text fields stay plain text (the app escapes them). SVG is accepted only if it is a single,
// self-contained drawing; anything that could run code or load something is dropped with a warning.

const MAX_TEXT = 6000;
const MAX_SVG = 60000;
const LETTERS = ["A", "B", "C", "D"];

function text(value, max = MAX_TEXT) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .trim()
    .slice(0, max);
}

const SVG_FORBIDDEN = /<\s*(script|foreignobject|iframe|object|embed|image|use|a|style|animate|set|link|meta)\b|\son[a-z]+\s*=|javascript:|data:|(?:xlink:)?href\s*=|url\s*\(|<!entity|<!doctype/i;

/** Returns [svg, warning]. */
function svg(value) {
  const raw = text(value, MAX_SVG + 1);
  if (!raw) return ["", null];
  if (raw.length > MAX_SVG) return ["", "Figure removed: drawing too large."];
  if (!/^<svg[\s>][\s\S]*<\/svg>$/i.test(raw) || (raw.match(/<svg[\s>]/gi) || []).length !== 1) {
    return ["", "Figure removed: not a single SVG drawing."];
  }
  if (SVG_FORBIDDEN.test(raw)) return ["", "Figure removed: it contained links, scripts or embedded content."];
  return [raw, null];
}

function tables(value) {
  return (Array.isArray(value) ? value : []).slice(0, 4).map(table => ({
    caption: text(table?.caption, 300),
    headers: (Array.isArray(table?.headers) ? table.headers : []).slice(0, 12).map(cell => text(cell, 200)),
    rows: (Array.isArray(table?.rows) ? table.rows : []).slice(0, 40)
      .map(row => (Array.isArray(row) ? row : []).slice(0, 12).map(cell => text(cell, 200)))
  })).filter(table => table.headers.length || table.rows.length);
}

/**
 * Normalises one question (from Claude or from an admin edit) into the stored shape.
 * Returns { question, warnings }.
 */
function question(input, defaults = {}) {
  const warnings = [];
  const options = (Array.isArray(input.options) ? input.options : []).map(option => text(option, 600)).filter(Boolean);
  const isChoice = options.length > 0;
  let correct = text(input.correct, 1).toUpperCase();
  if (isChoice) {
    if (options.length !== 4) warnings.push(`Has ${options.length} options; multiple choice needs exactly 4.`);
    if (!LETTERS.slice(0, options.length).includes(correct)) {
      warnings.push("Correct option is missing.");
      correct = "";
    }
  } else {
    correct = "";
  }
  const solutionSteps = (Array.isArray(input.solutionSteps) ? input.solutionSteps : []).map(step => text(step, 2000)).filter(Boolean).slice(0, 40);
  const [diagramSvg, svgWarning] = svg(input.diagramSvg);
  if (svgWarning) warnings.push(svgWarning);
  const out = {
    id: text(input.id || defaults.id, 120),
    section: defaults.section || text(input.section, 20),
    type: text(input.type || defaults.type, 30),
    marks: Number.isFinite(Number(input.marks)) ? Number(input.marks) : (defaults.marks ?? null),
    exerciseRef: text(input.exerciseRef ?? defaults.exerciseRef, 120),
    topic: text(input.topic ?? defaults.topic, 200),
    question: text(input.question),
    options: isChoice ? options : [],
    correct,
    solutionSteps,
    finalAnswer: text(input.finalAnswer, 1000),
    explanation: "",
    table: tables(input.table),
    diagramSvg,
    figureNote: text(input.figureNote, 120),
    warnings: [...(Array.isArray(input.warnings) ? input.warnings.map(w => text(w, 300)) : []), ...warnings]
  };
  // The current app shows `explanation` as its step list; keep it in step with solutionSteps.
  out.explanation = [...out.solutionSteps, out.finalAnswer ? `Answer: ${out.finalAnswer}` : ""].filter(Boolean).join("\n");
  if (!out.question) out.warnings.push("Question text is empty.");
  if (!out.solutionSteps.length) out.warnings.push("Solution is missing.");
  out.warnings = [...new Set(out.warnings)];
  return { question: out, warnings: out.warnings };
}

module.exports = { text, svg, tables, question };
