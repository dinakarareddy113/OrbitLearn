"use strict";

// The admin's whole-book splitter (app/src/main/assets/www/book-split.js): finding each chapter's
// pages in a book, and checking the page ranges before anything is cut. No PDF or emulator needed.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const split = require(path.join(__dirname, "..", "..", "app", "src", "main", "assets", "www", "book-split.js"));

const CHAPTERS = [
  { id: "ch1", number: 1, name: "Chemical Reactions and Equations" },
  { id: "ch2", number: 2, name: "Acids, Bases and Salts" },
  { id: "ch3", number: 3, name: "Metals and Non-metals" }
];

const BODY = 10;
const TITLE = 24;

/** One page of text items: a body paragraph, the chapter's running footer, and any extra items. */
function page(footer, ...extra) {
  return [
    { s: "Some ordinary body text that fills the page with small print, line after line.", h: BODY },
    { s: footer, h: 8 },
    ...extra
  ];
}

/** A chapter's first page, with its title in small caps the way a PDF gives it: in pieces. */
function opener(number, pieces) {
  return page("Science", { s: "C", h: 14 }, { s: "HAPTER", h: 11 }, { s: String(number), h: 40 }, ...pieces.map(s => ({ s, h: TITLE })));
}

// 14 pages: cover, contents, chapter 1 (3-6), chapter 2 (7-9), chapter 3 (10-12), answers (13-14).
function book() {
  return [
    page("", { s: "SCIENCE", h: 40 }, { s: "Textbook for Class X", h: 18 }),
    page("", { s: "CONTENTS", h: TITLE }, { s: "Chemical Reactions and Equations 1", h: 12 }, { s: "Acids, Bases and Salts 17", h: 12 }, { s: "Metals and Non-metals 37", h: 12 }),
    opener(1, ["C", "HEMICAL", "R", "EACTIONS", "AND", "E", "QUATIONS"]),
    page("Chemical Reactions and Equations"),
    // A later page that names the next chapter in body text must not be taken for its first page.
    page("Chemical Reactions and Equations", { s: "You will study this again in Chapter 2, Acids, Bases and Salts.", h: BODY }),
    page("Chemical Reactions and Equations", { s: "E X E R C I S E S", h: 16 }),
    opener(2, ["A", "CIDS", ",", "B", "ASES", "AND", "S", "ALTS"]),
    page("Acids, Bases and Salts"),
    page("Acids, Bases and Salts", { s: "E X E R C I S E S", h: 16 }),
    opener(3, ["M", "ETALS", "AND", "N", "ON", "-", "METALS"]),
    page("Metals and Non-metals"),
    page("Metals and Non-metals", { s: "E X E R C I S E S", h: 16 }),
    page("Science", { s: "A", h: 22 }, { s: "NSWERS", h: 18 }, { s: "Chapter 1", h: 14 }),
    page("Science")
  ];
}

function ranges(result) {
  return result.rows.map(row => [row.start, row.end]);
}

test("finds each chapter from the big title on its first page", () => {
  const result = split.find({ pages: split.pagesFromItems(book()), chapters: CHAPTERS });
  assert.equal(result.found, 3);
  // The contents page (2) lists every chapter and is skipped; the Answers pages are left out.
  assert.deepEqual(ranges(result), [[3, 6], [7, 9], [10, 12]]);
  assert.deepEqual(result.rows.map(row => row.source), ["title", "title", "title"]);
  assert.deepEqual(result.rows.map(row => row.id), ["ch1", "ch2", "ch3"]);
});

test("uses the PDF's bookmarks, including NCERT file names, when the pages have no readable text", () => {
  const blank = Array.from({ length: 14 }, () => ({ text: "", big: "" }));
  const outline = [
    { title: "Contents", page: 2 },
    { title: "Chapter 1 Chemical Reactions and Equations", page: 3 },
    { title: "jesc102", page: 7 },
    { title: "Chapter 3", page: 10 },
    { title: "Answers", page: 13 }
  ];
  const result = split.find({ pages: blank, outline, chapters: CHAPTERS });
  assert.deepEqual(ranges(result), [[3, 6], [7, 9], [10, 12]]);
  assert.deepEqual(result.rows.map(row => row.source), ["bookmark", "bookmark", "bookmark"]);
});

test("a chapter ends where a bookmark starts another part of the book: an extra chapter, a section page, an appendix", () => {
  const blank = Array.from({ length: 40 }, () => ({ text: "", big: "" }));
  const outline = [
    { title: "Front pages", page: 1 },
    { title: "Section I – Events and Processes", page: 3 },            // a section page before chapter 1
    { title: "Chapter 1 – Chemical Reactions and Equations", page: 5 },
    { title: "Chapter 2 – Acids, Bases and Salts", page: 11 },
    { title: "Section II – Livelihoods", page: 17 },                    // ends chapter 2 at page 16
    { title: "Chapter 3 – Metals and Non-metals", page: 19 },
    { title: "Chapter 4 – Consumer Rights", page: 27 },                 // a chapter the list does not have
    { title: "Appendix A1 – Proofs in Mathematics", page: 33 },
    { title: "Answers and Hints", page: 37 }
  ];
  const result = split.find({ pages: blank, outline, chapters: CHAPTERS });
  assert.deepEqual(ranges(result), [[5, 10], [11, 16], [19, 26]]);
  assert.deepEqual(result.marked, [3, 5, 11, 17, 19, 27, 33, 37]);
  assert.deepEqual(result.breaks, result.marked);
  assert.deepEqual(result.rows.map(row => row.source), ["bookmark", "bookmark", "bookmark"]);
});

test("bookmarks inside a chapter never cut it short", () => {
  const blank = Array.from({ length: 30 }, () => ({ text: "", big: "" }));
  const outline = [
    { title: "Chapter 1 Chemical Reactions and Equations", page: 3, depth: 0 },
    { title: "1.1 Chemical Equations", page: 4, depth: 1 },
    { title: "Section 1.2 Types of Reactions", page: 6, depth: 0 },     // numbered inside a chapter
    { title: "Exercises", page: 9, depth: 0 },
    { title: "Chapter 2 Acids, Bases and Salts", page: 11, depth: 0 },
    { title: "Part 1", page: 13, depth: 1 },                            // deeper than the chapters
    { title: "Appendix to this chapter", page: 15, depth: 1 },
    { title: "Chapter 3 Metals and Non-metals", page: 19, depth: 0 },
    { title: "Indexing metals", page: 22, depth: 0 }
  ];
  const result = split.find({ pages: blank, outline, chapters: CHAPTERS });
  assert.deepEqual(ranges(result), [[3, 10], [11, 18], [19, 30]]);
  assert.deepEqual(result.marked, [3, 11, 19]);
});

test("validate says so when a typed last page runs past a bookmarked part", () => {
  const rows = [{ id: "ch4", number: 4, start: 66, end: 104 }];
  const check = split.validate(rows, 104, [86], [86]);
  assert.equal(check.errors.length, 0);
  assert.match(check.warnings[0].message, /Chapter 4: a bookmark starts another part of the book at page 86, inside its pages/);
});

test("leaves a chapter it cannot find empty, and does not guess the end of the chapter before it", () => {
  const items = book();
  items[6] = page("");   // chapter 2's first page is a picture: no title text
  const result = split.find({ pages: split.pagesFromItems(items), chapters: CHAPTERS });
  assert.equal(result.found, 2);
  assert.deepEqual(ranges(result), [[3, null], [null, null], [10, 12]]);
});

test("finds nothing in a scanned book, so the admin types the pages", () => {
  const result = split.find({ pages: Array.from({ length: 30 }, () => ({ text: "", big: "" })), chapters: CHAPTERS });
  assert.equal(result.found, 0);
  assert.deepEqual(ranges(result), [[null, null], [null, null], [null, null]]);
});

test("falls back to the chapter name with 'Chapter N' when the PDF has one text size", () => {
  const flat = (...lines) => [{ s: lines.join(" "), h: BODY }];
  const items = [
    flat("Contents", "Chemical Reactions and Equations", "Acids, Bases and Salts", "Metals and Non-metals"),
    flat("Chapter 1", "Chemical Reactions and Equations", "body text"),
    flat("more body text"),
    flat("Chapter 2", "Acids, Bases and Salts", "body text"),
    flat("Chapter 3", "Metals and Non-metals", "body text"),
    flat("more body text")
  ];
  const result = split.find({ pages: split.pagesFromItems(items), chapters: CHAPTERS });
  assert.deepEqual(ranges(result), [[2, 3], [4, 4], [5, 6]]);
});

test("a chapter whose name is inside a later chapter's name still gets its own first page", () => {
  const chapters = [
    { id: "c10", number: 10, name: "Circles" },
    { id: "c11", number: 11, name: "Areas Related to Circles" }
  ];
  const title = (number, name) => page("Mathematics", { s: `CHAPTER ${number}`, h: 14 }, { s: name, h: TITLE });
  const items = [title(10, "Circles"), page("Circles"), title(11, "Areas Related to Circles"), page("Areas Related to Circles")];
  const result = split.find({ pages: split.pagesFromItems(items), chapters });
  assert.deepEqual(ranges(result), [[1, 2], [3, 4]]);
});

test("textQuality tells normal text from a scan and from letters that come out as symbols", () => {
  assert.equal(split.textQuality(book()), "ok");
  assert.equal(split.textQuality([[], [{ s: "12", h: 8 }], []]), "none");
  // What pdf.js gives for a real NCERT chapter: symbols instead of letters, with readable page numbers.
  const symbols = Array.from({ length: 4 }, (_, i) => [{ s: "❆ ✁ ✂ ✄ ☎ ✆ ✝ ✄ ✞ ✄ ✝ ❛ ✂ ✟ ✝ ✠ ✡ ✄ ✷ ❈ ☛ ☞ ✌ ✍ ✎ ✏ ❨ ♦ ✑ ✒ ✓ ✔ ✕ ✖", h: 10.5 }, { s: String(18 + i), h: 8 }]);
  assert.equal(split.textQuality(symbols), "unreadable");
  assert.equal(split.find({ pages: split.pagesFromItems(symbols), chapters: CHAPTERS }).found, 0);
});

// The main text size pdf.js reports for each of the 282 pages of the NCERT Class 10 Science book (the
// older, 16-chapter edition; 0 = a page with almost no text). Its words cannot be read, but each
// chapter's first page reports its text at about 25, far above every ordinary page.
const SCIENCE_PAGE_SIZES = [
  0, 24.5, 10.5, 10, 7.5, 7.5, 13, 7, 10.5, 10.5, 13, 10.5, 10, 12.5, 7.5, 7.5, 7.5, 25, 12.5, 10.5, 10.5, 10.5, 13, 10.5,
  10.5, 13, 10.5, 10.5, 13, 10.5, 7.5, 7.5, 10.5, 12.5, 7.5, 7.5, 7.5, 24.5, 10.5, 10.5, 13, 10.5, 10.5, 10, 10.5, 10, 13, 7.5,
  10, 12.5, 9.5, 10, 10, 12.5, 9.5, 13, 7.5, 7.5, 24.5, 7.5, 7.5, 13, 9.5, 9.5, 10, 10, 9.5, 10.5, 12.5, 10, 10.5, 13,
  10.5, 10.5, 13, 7.5, 13, 7.5, 7.5, 24.5, 9.5, 13, 7.5, 10, 10.5, 12.5, 0, 10.5, 10.5, 10.5, 13, 7.5, 7.5, 25, 7.5, 13,
  10.5, 10.5, 10, 10.5, 7, 13, 7.5, 10.5, 7, 13, 7.5, 7.5, 10, 10.5, 13, 7.5, 13, 7.5, 24.5, 10, 10, 9.5, 7.5, 13,
  9.5, 10.5, 13, 10, 7.5, 13, 7, 25, 13, 10.5, 10.5, 10, 10.5, 12.5, 9.5, 10.5, 7.5, 10, 10, 7.5, 13, 7.5, 25, 12.5,
  10.5, 10, 9.5, 13, 7.5, 10, 13, 13, 9.5, 10, 7.5, 10, 13, 10, 13, 7.5, 25.5, 11, 10.5, 11, 10, 7.5, 10.5, 11,
  13.5, 10, 7.5, 13.5, 11, 11, 10, 7.5, 13.5, 10.5, 11, 11, 7.5, 10, 7.5, 10, 13.5, 7.5, 7.5, 24.5, 10, 9.5, 12.5, 9.5,
  10, 10.5, 9.5, 9.5, 10.5, 7.5, 7.5, 25, 13, 9.5, 13, 10.5, 7.5, 10.5, 10.5, 7.5, 7.5, 12.5, 10.5, 10.5, 7.5, 12.5, 7.5, 7.5,
  13, 9, 13, 9.5, 13, 7.5, 7.5, 24.5, 33.5, 9.5, 10.5, 9.5, 13, 13, 10.5, 13, 9.5, 13, 7.5, 10.5, 26.5, 13, 13, 7.5,
  7.5, 7, 24.5, 13, 10, 9.5, 9.5, 7.5, 13, 10, 9.5, 9.5, 10.5, 13, 13, 7, 24.5, 13, 10.5, 10.5, 7.5, 12.5, 10.5, 10.5,
  12.5, 7.5, 25, 7.5, 10.5, 13, 10.5, 10.5, 10, 33, 9.5, 9.5, 13, 10.5, 10.5, 7, 7.5, 7.5
];
const SCIENCE_FIRST_PAGES = [2, 18, 38, 59, 80, 94, 115, 128, 143, 161, 188, 200, 224, 243, 257, 267];
const sciencePages = () => SCIENCE_PAGE_SIZES.map(size => ({ text: "", big: "", size, chars: size ? 1500 : 0 }));
const numbered = count => Array.from({ length: count }, (_, i) => ({ id: `ch${i + 1}`, number: i + 1, name: `Name ${i + 1}` }));

test("layoutBreaks finds the 16 chapter first pages of the real Science book, and nothing else", () => {
  // Pages 225, 237 and 274 also report large text but are ordinary pages; they must not be taken.
  assert.deepEqual(split.layoutBreaks(sciencePages()), SCIENCE_FIRST_PAGES);
});

test("layoutBreaks finds nothing in a book with ordinary text sizes", () => {
  assert.deepEqual(split.layoutBreaks(split.pagesFromItems(book())), []);
  assert.deepEqual(split.layoutBreaks(Array.from({ length: 40 }, () => ({ text: "", big: "", size: 10, chars: 1500 }))), []);
});

test("a book whose words cannot be read: the list has other chapters than the book, so nothing is assigned", () => {
  // The app's Science list has 13 chapters; this edition of the book has 16.
  const result = split.find({ pages: sciencePages(), chapters: numbered(13) });
  assert.equal(result.found, 0);
  assert.deepEqual(result.breaks, SCIENCE_FIRST_PAGES);
  assert.ok(result.rows.every(row => row.start === null && row.end === null));
});

test("a book whose words cannot be read: as many chapters as the list, so they are matched in order", () => {
  const result = split.find({ pages: sciencePages(), chapters: numbered(16) });
  assert.equal(result.found, 16);
  assert.deepEqual(result.rows.map(row => row.start), SCIENCE_FIRST_PAGES);
  assert.deepEqual(result.rows.slice(0, 3).map(row => row.end), [17, 37, 58]);
  assert.equal(result.rows[15].end, 282);
  assert.ok(result.rows.every(row => row.source === "layout"));
});

test("validate warns when a chapter's pages contain another chapter's first page", () => {
  const rows = [{ id: "ch4", number: 4, start: 59, end: 93 }, { id: "ch5", number: 5, start: 94, end: 114 }];
  const check = split.validate(rows, 282, SCIENCE_FIRST_PAGES);
  assert.equal(check.errors.length, 0);
  assert.deepEqual(check.warnings.map(warning => warning.id), ["ch4"]);
  assert.match(check.warnings[0].message, /Chapter 4: page 80, inside its pages, looks like the first page of another chapter/);
  // A chapter's own first page is not "inside" it.
  assert.equal(split.validate([{ id: "ch4", number: 4, start: 59, end: 79 }], 282, SCIENCE_FIRST_PAGES).warnings.length, 0);
});

test("validate accepts clean ranges and skips empty rows", () => {
  const check = split.validate([
    { id: "ch1", number: 1, start: 3, end: 6 },
    { id: "ch2", number: 2, start: null, end: null },
    { id: "ch3", number: 3, start: 10, end: 12 }
  ], 14);
  assert.deepEqual(check, { errors: [], warnings: [], ready: 2 });
});

test("validate reports half-filled, out-of-range, reversed and overlapping ranges", () => {
  const check = split.validate([
    { id: "ch1", number: 1, start: 3, end: "" },
    { id: "ch2", number: 2, start: 7, end: 40 },
    { id: "ch3", number: 3, start: 9, end: 8 },
    { id: "ch4", number: 4, start: 2, end: 5 },
    { id: "ch5", number: 5, start: 5, end: 6 },
    { id: "ch6", number: 6, start: 7.5, end: 9 }
  ], 14);
  assert.equal(check.ready, 1);
  assert.deepEqual(check.errors.map(error => error.id), ["ch1", "ch2", "ch3", "ch5", "ch6"]);
  assert.match(check.errors[0].message, /both the first page and the last page/);
  assert.match(check.errors[1].message, /between 1 and 14/);
  assert.match(check.errors[2].message, /first page is after the last page/);
  assert.match(check.errors[3].message, /overlap Chapter 4 \(pages 2–5\)/);
});

test("validate warns when one chapter is longer than a chapter should be", () => {
  const check = split.validate([{ id: "ch1", number: 1, start: 1, end: split.LONG_CHAPTER + 1 }], 282);
  assert.equal(check.errors.length, 0);
  assert.equal(check.ready, 1);
  assert.match(check.warnings[0].message, /61 pages is long for one chapter/);
});
