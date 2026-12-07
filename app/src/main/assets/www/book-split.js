// Admin tool: cut a whole textbook PDF into one PDF per chapter, in this browser.
// No AI call is made and the whole book is never uploaded. app.js loads this file only when an
// admin opens "Split whole book", so students never download it.
// find(), validate() and pagesFromItems() are pure; functions/test/book-split.test.js runs them in Node.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OrbitBookSplit = api;
})(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';

  const BIG_TEXT = 1.4;      // a heading is at least this many times taller than the book's body text
  const LONG_CHAPTER = 60;   // pages; more than this is probably two chapters or a whole book
  const PDF_LIB = {
    src: 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',
    integrity: 'sha512-z8IYLHO8bTgFqj+yrPyIJnzBDf7DDhWwiEsk4sY+Oe6J2M+WQequeGS7qioI5vT6rXgVRb4K1UVQC5ER7MKzKQ=='
  };

  // Letters and digits only, so "A CIDS , B ASES AND S ALTS" (small caps come out of a PDF in pieces)
  // still matches "Acids, Bases and Salts".
  function compact(text) {
    return String(text || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '');
  }

  // A bookmark that starts a part of the book: a chapter, a section, an appendix, the answers.
  // "Section 1.2" and "Exercise 1.1" are inside a chapter and do not count.
  const NEW_PART = /^\s*(?:(?:chapter|unit|lesson|section|part)\s*[-–:]?\s*(?:\d+|[ivxlc]+)(?![.\w])|(?:appendix|appendices|annexure|answers?|hints|glossary|index|bibliography|references)\b)/i;
  const NCERT_FILE = /^[a-z]{4}\d(?:\d\d|ps|an|gl|a\d)$/;   // jesc102, jemh1a1, jess1ps

  function numberPattern(number) {
    return new RegExp(`chapter0*${number}(?!\\d)|(?<!\\d)0*${number}chapter`);
  }

  /**
   * Turns pdf.js text items into what find() needs.
   * itemsPerPage: one array per page of { s: text, h: text height }.
   * Returns [{ text, big, size, chars }]: big is only the text set clearly larger than the book's body
   * text; size is the text size most of that page is set in, and chars how much text the page has.
   */
  function pagesFromItems(itemsPerPage) {
    const weight = new Map();
    for (const items of itemsPerPage) {
      for (const item of items) {
        const size = Math.round(item.h * 2) / 2;
        if (size > 0) weight.set(size, (weight.get(size) || 0) + String(item.s).trim().length);
      }
    }
    let body = 0;
    let most = 0;
    for (const [size, count] of weight) {
      if (count > most) { most = count; body = size; }
    }
    return itemsPerPage.map(items => {
      const onPage = new Map();
      let chars = 0;
      for (const item of items) {
        const length = String(item.s).trim().length;
        const size = Math.round(item.h * 2) / 2;
        onPage.set(size, (onPage.get(size) || 0) + length);
        chars += length;
      }
      let size = 0;
      let top = 0;
      for (const [value, count] of onPage) {
        if (count > top) { top = count; size = value; }
      }
      return {
        text: items.map(item => item.s).join(' '),
        big: items.filter(item => body && item.h >= body * BIG_TEXT).map(item => item.s).join(' '),
        size,
        chars
      };
    });
  }

  /**
   * Pages that look like the first page of a chapter, judged by layout alone, for books whose words
   * cannot be read. In such PDFs (the NCERT Class 10 Science book is one) a chapter's first page
   * reports nearly all of its text at one size, far above every ordinary page, and all chapters share
   * that size. Returns page numbers counting from 1, or [] when the book shows no such pattern.
   * These are only candidates: the admin checks each one in the page viewer.
   */
  function layoutBreaks(pages) {
    const full = pages
      .map((page, index) => ({ number: index + 1, size: page.size || 0, chars: page.chars || 0 }))
      .filter(page => page.size > 0 && page.chars >= 200);
    if (full.length < 10) return [];
    const sizes = full.map(page => page.size).sort((a, b) => a - b);
    const median = sizes[Math.floor(sizes.length / 2)];
    const large = full.filter(page => page.size >= median * 1.8).sort((a, b) => a.size - b.size);
    // Pages within half a point of each other form a group; the biggest group is the chapters.
    const groups = [];
    for (const page of large) {
      const group = groups[groups.length - 1];
      if (group && page.size - group[group.length - 1].size <= 0.5) group.push(page);
      else groups.push([page]);
    }
    const best = groups.reduce((a, b) => (b.length > a.length ? b : a), []);
    if (best.length < 2 || best.length > full.length * 0.4) return [];
    return best.map(page => page.number).sort((a, b) => a - b);
  }

  /**
   * Says whether a program can read the book's words. itemsPerPage as for pagesFromItems().
   * 'none': a scan (pictures of pages). 'unreadable': the letters come out as symbols, as in many
   * NCERT PDFs, because of how their fonts are stored. 'ok': normal text.
   */
  function textQuality(itemsPerPage) {
    let all = 0;
    let readable = 0;
    for (const items of itemsPerPage) {
      for (const item of items) {
        const text = String(item.s).replace(/\s+/g, '');
        all += text.length;
        readable += (text.match(/[\p{L}\p{M}\p{N}]/gu) || []).length;
      }
    }
    if (all < itemsPerPage.length * 20) return 'none';
    return readable < all * 0.5 ? 'unreadable' : 'ok';
  }

  // Picks one start page per chapter, in book order, with the best total score.
  // A chapter with no good page is left out instead of guessed. Ties go to the earliest page.
  function assign(score, pageCount, minimum) {
    const count = score.length;
    const best = Array.from({ length: count + 1 }, () => new Int32Array(pageCount + 2));
    for (let c = count - 1; c >= 0; c--) {
      for (let p = pageCount - 1; p >= 0; p--) {
        const take = score[c][p] >= minimum ? score[c][p] + best[c + 1][p + 1] : -1;
        best[c][p] = Math.max(take, best[c + 1][p], best[c][p + 1]);
      }
    }
    const starts = [];
    let p = 0;
    for (let c = 0; c < count; c++) {
      let chosen = -1;
      for (let q = p; q < pageCount; q++) {
        if (score[c][q] >= minimum && score[c][q] + best[c + 1][q + 1] === best[c][p]) { chosen = q; break; }
      }
      starts.push(chosen);
      if (chosen >= 0) p = chosen + 1;
    }
    return starts;
  }

  /**
   * Finds each chapter's pages in a whole book.
   * pages: [{ text, big }] per page; outline: [{ title, page, depth }] PDF bookmarks (page counts from
   * 1, depth 0 is the top level); chapters: [{ id, number, name }] in book order.
   * Returns { rows: [{ id, start, end, source }], found, breaks, marked }. Pages count from 1. start and
   * end are null when the chapter was not found; end is also null when the next chapter was not found,
   * because guessing it could put two chapters in one file. source says how a chapter was found:
   * 'bookmark', 'title', or 'layout' (by position only: see layoutBreaks()).
   * marked: pages where a bookmark starts a part of the book (a chapter, also one the list does not
   * have, a section, an appendix, the answers). A chapter ends before the next of these.
   * breaks: every page where another part may start: layoutBreaks()'s pages and the marked ones.
   */
  function find({ pages, outline = [], chapters }) {
    const pageCount = pages.length;
    const text = pages.map(page => compact(page.text));
    const big = pages.map(page => compact(page.big));
    const names = chapters.map(chapter => compact(chapter.name));
    const numbers = chapters.map(chapter => numberPattern(chapter.number));

    // A contents page lists many chapter names; it is never a chapter's first page.
    // Longest names first, each match removed, so "Areas Related to Circles" is not also counted as "Circles".
    const contentsAt = Math.min(3, Math.max(2, chapters.length));
    const longestFirst = names.filter(Boolean).sort((a, b) => b.length - a.length);
    const isContents = text.map(pageText => {
      let rest = pageText;
      let listed = 0;
      for (const name of longestFirst) {
        if (rest.includes(name)) {
          listed += 1;
          rest = rest.split(name).join(' ');
        }
      }
      return listed >= contentsAt;
    });

    const marks = chapters.map(() => new Map());
    const depthOf = entry => Number(entry.depth) || 0;
    let chapterDepth = Infinity;   // how deep in the bookmark tree the chapters are
    for (const entry of outline) {
      const index = Number(entry.page) - 1;
      if (!Number.isInteger(index) || index < 0 || index >= pageCount) continue;
      const title = compact(entry.title);
      const fileCode = title.match(/^[a-z]{4}\d(\d\d)$/);   // NCERT file names such as jesc102 = chapter 2
      chapters.forEach((chapter, c) => {
        let value = 0;
        if (names[c] && title.includes(names[c])) value = 4;
        else if (numbers[c].test(title) || (fileCode && Number(fileCode[1]) === Number(chapter.number))) value = 3;
        if (value) chapterDepth = Math.min(chapterDepth, depthOf(entry));
        if (value > (marks[c].get(index) || 0)) marks[c].set(index, value);
      });
    }
    if (!Number.isFinite(chapterDepth)) chapterDepth = 0;
    // Bookmarks no deeper than the chapters' own that start a part of the book. Pages count from 1.
    const marked = [...new Set(outline
      .filter(entry => depthOf(entry) <= chapterDepth && (NEW_PART.test(String(entry.title || '')) || NCERT_FILE.test(compact(entry.title))))
      .map(entry => Number(entry.page))
      .filter(page => Number.isInteger(page) && page >= 1 && page <= pageCount))].sort((a, b) => a - b);

    const scoreFor = strict => chapters.map((chapter, c) => {
      const row = new Int32Array(pageCount);
      for (let p = 0; p < pageCount; p++) {
        let heading = 0;
        if (names[c] && !isContents[p]) {
          const inBig = big[p].includes(names[c]);
          const inText = inBig || text[p].includes(names[c]);
          const numbered = numbers[c].test(text[p]);
          if (inBig) heading = 3 + (numbered ? 1 : 0);
          else if (inText && numbered && !strict) heading = 3;
        }
        row[p] = heading + (marks[c].get(p) || 0);
      }
      return row;
    });

    let score = scoreFor(true);
    let starts = assign(score, pageCount, 3);
    // Some PDFs have no usable text sizes. Then a page with the chapter's name and "Chapter N" will do.
    if (starts.filter(start => start >= 0).length < chapters.length / 2) {
      const looseScore = scoreFor(false);
      const loose = assign(looseScore, pageCount, 3);
      if (loose.filter(start => start >= 0).length > starts.filter(start => start >= 0).length) {
        starts = loose;
        score = looseScore;
      }
    }

    const lastStart = starts[chapters.length - 1];
    let backMatter = -1;
    if (lastStart >= 0) {
      for (let p = lastStart + 1; p < pageCount && backMatter < 0; p++) {
        if (big[p].startsWith('answers')) backMatter = p;
      }
    }

    const rows = chapters.map((chapter, c) => {
      const start = starts[c];
      if (start < 0) return { id: chapter.id, start: null, end: null, source: '' };
      let end = null;
      if (c === chapters.length - 1) end = backMatter > start ? backMatter : pageCount;
      else if (starts[c + 1] >= 0) end = starts[c + 1];
      // The next bookmarked part may come first: a chapter the list does not have, a section page,
      // an appendix. The chapter ends on the page before it.
      const part = marked.find(page => page > start + 1);
      if (part !== undefined && (end === null || part - 1 < end)) end = part - 1;
      return { id: chapter.id, start: start + 1, end, source: marks[c].get(start) ? 'bookmark' : 'title' };
    });
    const found = rows.filter(row => row.start).length;
    const layout = layoutBreaks(pages);
    const breaks = [...new Set([...layout, ...marked])].sort((a, b) => a - b);
    // No chapter could be found by name, but the layout shows exactly as many chapters as the list
    // has: take them in order. The admin is told these were matched by position, not by name.
    if (!found && layout.length === chapters.length) {
      return {
        rows: chapters.map((chapter, c) => ({ id: chapter.id, start: layout[c], end: c + 1 < layout.length ? layout[c + 1] - 1 : pageCount, source: 'layout' })),
        found: chapters.length,
        breaks,
        marked
      };
    }
    return { rows, found, breaks, marked };
  }

  /**
   * Checks the page ranges the admin is about to cut. rows: [{ id, number, start, end }] in book order;
   * a row with both pages empty is skipped. breaks and marked: find()'s lists, if any. Returns
   * { errors, warnings, ready } where errors and warnings are [{ id, message }] and ready is how many
   * chapters can be cut.
   */
  function validate(rows, pageCount, breaks = [], marked = []) {
    const errors = [];
    const warnings = [];
    let ready = 0;
    let previous = null;
    const blank = value => value === null || value === undefined || value === '';
    for (const row of rows) {
      if (blank(row.start) && blank(row.end)) continue;
      const start = Number(row.start);
      const end = Number(row.end);
      const fail = message => errors.push({ id: row.id, message });
      if (blank(row.start) || blank(row.end)) fail(`Chapter ${row.number}: give both the first page and the last page.`);
      else if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < 1 || start > pageCount || end > pageCount) fail(`Chapter ${row.number}: pages must be between 1 and ${pageCount}.`);
      else if (start > end) fail(`Chapter ${row.number}: the first page is after the last page.`);
      else if (previous && start <= previous.end) fail(`Chapter ${row.number}: its pages overlap Chapter ${previous.number} (pages ${previous.start}–${previous.end}).`);
      else {
        ready += 1;
        previous = { number: row.number, start, end };
        if (end - start + 1 > LONG_CHAPTER) warnings.push({ id: row.id, message: `Chapter ${row.number}: ${end - start + 1} pages is long for one chapter. Check its last page.` });
        const inside = breaks.find(page => page > start && page <= end);
        if (inside && marked.includes(inside)) warnings.push({ id: row.id, message: `Chapter ${row.number}: a bookmark starts another part of the book at page ${inside}, inside its pages. Check its last page.` });
        else if (inside) warnings.push({ id: row.id, message: `Chapter ${row.number}: page ${inside}, inside its pages, looks like the first page of another chapter. Check its last page.` });
      }
    }
    return { errors, warnings, ready };
  }

  // ---------- browser only ----------

  let pdfLibPromise = null;

  function loadPdfLib() {
    if (root.PDFLib) return Promise.resolve(root.PDFLib);
    if (!pdfLibPromise) {
      pdfLibPromise = new Promise((resolve, reject) => {
        const script = root.document.createElement('script');
        script.src = PDF_LIB.src;
        script.integrity = PDF_LIB.integrity;
        script.crossOrigin = 'anonymous';
        script.onload = () => (root.PDFLib ? resolve(root.PDFLib) : reject(new Error('The PDF cutter did not load.')));
        script.onerror = () => {
          pdfLibPromise = null;
          reject(new Error('Could not load the PDF cutter. Check your internet connection and try again.'));
        };
        root.document.head.appendChild(script);
      });
    }
    return pdfLibPromise;
  }

  async function readOutline(pdf) {
    const entries = [];
    async function walk(nodes, depth) {
      for (const node of nodes || []) {
        if (entries.length >= 400) return;
        try {
          const dest = typeof node.dest === 'string' ? await pdf.getDestination(node.dest) : node.dest;
          if (Array.isArray(dest) && dest[0] !== null && dest[0] !== undefined) {
            const index = typeof dest[0] === 'object' ? await pdf.getPageIndex(dest[0]) : Number(dest[0]);
            if (Number.isInteger(index)) entries.push({ title: String(node.title || ''), page: index + 1, depth });
          }
        } catch (_) { /* a bookmark that points nowhere is ignored */ }
        if (depth < 2) await walk(node.items, depth + 1);
      }
    }
    try {
      await walk(await pdf.getOutline(), 0);
    } catch (_) { /* no bookmarks */ }
    return entries;
  }

  /**
   * Reads a whole book with pdf.js: every page's text and text sizes, plus the bookmarks.
   * Returns { pdf, pageCount, pages, outline, text } where text is textQuality()'s answer.
   * Call pdf.destroy() when done with it.
   */
  async function readBook(file, pdfjsLib, onProgress) {
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const itemsPerPage = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      const items = content.items
        .filter(item => item.str && item.str.trim())
        .map(item => ({ s: item.str, h: item.height || Math.hypot(item.transform[2], item.transform[3]) }));
      itemsPerPage.push(items);
      page.cleanup();
      if (onProgress) onProgress(number, pdf.numPages);
    }
    return {
      pdf,
      pageCount: pdf.numPages,
      pages: pagesFromItems(itemsPerPage),
      outline: await readOutline(pdf),
      text: textQuality(itemsPerPage)
    };
  }

  /** Draws one page (counting from 1) of a book read with readBook() onto a canvas. */
  async function drawPage(pdf, number, canvas, width) {
    const page = await pdf.getPage(number);
    const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  }

  /** Opens the book for cutting. Keep the result and pass it to cut() for each chapter. */
  async function openForCutting(file) {
    const lib = await loadPdfLib();
    try {
      return await lib.PDFDocument.load(await file.arrayBuffer());
    } catch (error) {
      if (/encrypt/i.test(String(error && error.message))) {
        // NCERT's Maths chapter files are like this: they open with no password, but are saved encrypted.
        throw new Error('This PDF is protected (saved in an encrypted form), so it cannot be cut. Open it, choose Print › Save as PDF, and choose that copy instead.');
      }
      throw error;
    }
  }

  /** Returns the bytes of a new PDF holding pages start..end (counting from 1) of the book. */
  async function cut(source, start, end) {
    const lib = await loadPdfLib();
    const chapter = await lib.PDFDocument.create();
    const indices = Array.from({ length: end - start + 1 }, (_, i) => start - 1 + i);
    for (const page of await chapter.copyPages(source, indices)) chapter.addPage(page);
    return chapter.save();
  }

  return { LONG_CHAPTER, compact, pagesFromItems, textQuality, layoutBreaks, find, validate, readBook, drawPage, openForCutting, cut };
});
