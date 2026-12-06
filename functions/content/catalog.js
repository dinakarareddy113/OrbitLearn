"use strict";

// Class 10 chapter catalog, built from content/syllabus/class10.json.
// Chapter ids look like cbse-10-mathematics-ch5 or cbse-10-social-science-history-ch2.

const syllabus = require("./syllabus/class10.json");

function slug(text) {
  return String(text).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function buildChapters() {
  const chapters = [];
  for (const { subject, books } of syllabus.subjects) {
    const multiBook = books.length > 1;
    for (const book of books) {
      book.chapters.forEach((name, index) => {
        const number = index + 1;
        const id = ["cbse", syllabus.grade, slug(subject), multiBook ? book.book : null, `ch${number}`].filter(Boolean).join("-");
        chapters.push({
          id,
          curriculum: syllabus.curriculum,
          grade: syllabus.grade,
          subject,
          book: book.book,
          bookTitle: book.title,
          number,
          name,
          title: `Chapter ${number} – ${name}`,
          storagePath: `textbooks/cbse/${syllabus.grade}/${slug(subject)}/${multiBook ? `${book.book}-` : ""}ch${number}.pdf`
        });
      });
    }
  }
  return chapters;
}

const CHAPTERS = buildChapters();
const BY_ID = new Map(CHAPTERS.map(chapter => [chapter.id, chapter]));

function getChapter(chapterId) {
  return BY_ID.get(String(chapterId || "")) || null;
}

function requireChapter(chapterId) {
  const chapter = getChapter(chapterId);
  if (!chapter) {
    const error = new Error("Unknown chapter.");
    error.status = 404;
    throw error;
  }
  return chapter;
}

module.exports = { syllabus, CHAPTERS, getChapter, requireChapter, slug };
