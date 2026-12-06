// OrbitLearn Pro content loader.
// Pro past papers and "Important" question sets are not shipped in the app. They live in Firestore
// (premiumPastPapers, premiumImportantSets) and firestore.rules only return them to students whose
// server-side Pro status is active. Loaded content is kept in memory for this session only, never in
// localStorage, so it is gone once the app closes.
(function () {
  'use strict';

  const cache = new Map();

  function importantSetId(subject, chapterNumber) {
    return `${String(subject || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-ch${chapterNumber}`;
  }

  async function load(path) {
    if (cache.has(path)) return cache.get(path);
    const cloud = window.OrbitCloud;
    if (!cloud?.getFirestoreDocument) {
      throw Object.assign(new Error('Sign in to open OrbitLearn Pro content.'), { code: 'signed_out' });
    }
    const request = cloud.getFirestoreDocument(path);
    cache.set(path, request);
    try {
      return await request;
    } catch (error) {
      cache.delete(path); // retry next time (for example after the student subscribes)
      throw error;
    }
  }

  /** Full past paper (questions and step-by-step solutions). Throws with code 'not_pro' without Pro. */
  function loadPastPaper(paperId) {
    return load(`premiumPastPapers/${encodeURIComponent(paperId)}`);
  }

  /** Pro "Important" questions for one chapter, or [] when that chapter has none. */
  async function loadImportantQuestions(subject, chapterNumber) {
    try {
      const set = await load(`premiumImportantSets/${encodeURIComponent(importantSetId(subject, chapterNumber))}`);
      return Array.isArray(set?.questions) ? set.questions : [];
    } catch (error) {
      if (error.code === 'not_found') return [];
      throw error;
    }
  }

  /** Drop everything loaded, e.g. on sign-out or when Pro ends. */
  function clear() {
    cache.clear();
  }

  window.OrbitPremium = Object.freeze({ loadPastPaper, loadImportantQuestions, importantSetId, clear });
})();
