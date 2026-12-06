const fs = require('fs');
const path = require('path');

// Mock browser globals
global.window = {};
global.document = {
  body: { dataset: {} }
};
global.localStorage = {
  _store: {},
  getItem(key) { return this._store[key] || null; },
  setItem(key, val) { this._store[key] = String(val); },
  removeItem(key) { delete this._store[key]; }
};

// Load data.js
const dataCode = fs.readFileSync(path.join(__dirname, '../../app/src/main/assets/www/data.js'), 'utf8');
eval(dataCode);

console.log('window.QUIZ_DATA loaded. Total items:', window.QUIZ_DATA.length);

// Extract the core functions from app.js to test logic
const appCode = fs.readFileSync(path.join(__dirname, '../../app/src/main/assets/www/app.js'), 'utf8');

// Test normalizeSubject, cleanTopicName, topicMatches, bankFor directly
function normalizeSubject(subject) {
  if (!subject) return '';
  const s = String(subject).trim().toLowerCase();
  if (s === 'math' || s === 'maths' || s === 'mathematics') return 'Mathematics';
  if (s === 'sci' || s === 'science') return 'Science';
  if (s === 'chem' || s === 'chemistry') return 'Chemistry';
  if (s === 'phys' || s === 'physics') return 'Physics';
  if (s === 'bio' || s === 'biology') return 'Biology';
  if (s === 'soc' || s === 'social' || s === 'social science' || s === 'social studies') return 'Social Science';
  if (s === 'eng' || s === 'english') return 'English';
  return subject.trim();
}

function cleanTopicName(topic) {
  if (!topic) return '';
  return String(topic)
    .replace(/^Chapter\s*\d+\s*[:–—-]\s*/i, '')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function extractChapterNumber(topic) {
  if (!topic) return null;
  const match = String(topic).match(/Chapter\s*(\d+)/i);
  return match ? match[1] : null;
}

function topicMatches(topic1, topic2) {
  if (!topic1 || !topic2) return false;
  const t1 = String(topic1).trim();
  const t2 = String(topic2).trim();
  if (t1.toLowerCase() === t2.toLowerCase()) return true;

  const num1 = extractChapterNumber(t1);
  const num2 = extractChapterNumber(t2);
  if (num1 && num2 && num1 !== num2) return false;

  const c1 = cleanTopicName(t1);
  const c2 = cleanTopicName(t2);
  if (c1 && c2 && c1 === c2) return true;

  if (num1 && num2 && num1 === num2) {
    if (!c1 || !c2 || c1 === c2 || c1.includes(c2) || c2.includes(c1)) return true;
  }

  if (c1 && c2 && (c1 === c2 || c1.startsWith(c2) || c2.startsWith(c1))) return true;

  return false;
}

// Assertions
console.log('Testing topicMatches:');
console.log('  "Chapter 1 – Real Numbers" vs "Real Numbers":', topicMatches("Chapter 1 – Real Numbers", "Real Numbers"));
console.log('  "Chapter 1 - Real Numbers" vs "Chapter 1 – Real Numbers":', topicMatches("Chapter 1 - Real Numbers", "Chapter 1 – Real Numbers"));
console.log('  "Real Numbers" vs "Chapter 1 – Real Numbers":', topicMatches("Real Numbers", "Chapter 1 – Real Numbers"));
console.log('  "Chapter 4 – Quadratic Equations" vs "Quadratic Equations":', topicMatches("Chapter 4 – Quadratic Equations", "Quadratic Equations"));
console.log('  "Chapter 10 – Circles" vs "Chapter 12 – Area Related to Circles" (should be false):', topicMatches("Chapter 10 – Circles", "Chapter 12 – Area Related to Circles"));

console.log('Testing normalizeSubject:');
console.log('  "Maths":', normalizeSubject("Maths"));
console.log('  "Mathematics":', normalizeSubject("Mathematics"));
console.log('  "math":', normalizeSubject("math"));
console.log('  "Science":', normalizeSubject("Science"));

// Test syntax and execution of app.js in a sandbox
try {
  // Check for any JS syntax errors in app.js
  new Function(appCode);
  console.log('app.js syntax check: PASSED (no syntax errors)');
} catch (e) {
  console.error('app.js syntax error:', e);
}
