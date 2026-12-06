'use strict';

/**
 * Gives (or removes) OrbitLearn admin access: the Firebase Auth custom claim admin: true.
 * Admins can upload textbook PDFs, start question generation, review and publish.
 * The server checks this claim on every admin route; the app's local role setting no longer counts.
 *
 * Usage (from the repo root, after `npm install` in functions/; uses
 * `gcloud auth application-default login` or GOOGLE_APPLICATION_CREDENTIALS):
 *   node scripts/set-admin.js --project first-project-6f4ed --email teacher@example.com
 *   node scripts/set-admin.js --project first-project-6f4ed --email teacher@example.com --remove
 *   node scripts/set-admin.js --project first-project-6f4ed --list
 * The person must sign out and back in (or wait up to an hour) for the change to reach the app.
 */

const path = require('path');

const root = path.join(__dirname, '..');
const { initializeApp } = require(path.join(root, 'functions', 'node_modules', 'firebase-admin', 'lib', 'app'));
const { getAuth } = require(path.join(root, 'functions', 'node_modules', 'firebase-admin', 'lib', 'auth'));

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

async function listAdmins(auth) {
  let pageToken;
  const admins = [];
  do {
    const page = await auth.listUsers(1000, pageToken);
    page.users.filter(user => user.customClaims?.admin === true).forEach(user => admins.push(user.email || user.uid));
    pageToken = page.pageToken;
  } while (pageToken);
  console.log(admins.length ? admins.join('\n') : 'No admins yet.');
}

async function main() {
  const projectId = argValue('--project');
  if (!projectId) throw new Error('Pass --project <firebase project id>.');
  const auth = getAuth(initializeApp({ projectId }));
  if (process.argv.includes('--list')) return listAdmins(auth);

  const email = argValue('--email');
  if (!email) throw new Error('Pass --email <the admin\'s sign-in email>.');
  const user = await auth.getUserByEmail(email);
  const remove = process.argv.includes('--remove');
  const claims = { ...(user.customClaims || {}) };
  if (remove) delete claims.admin;
  else claims.admin = true;
  await auth.setCustomUserClaims(user.uid, claims);
  console.log(`${email}: admin ${remove ? 'removed' : 'granted'}. Ask them to sign out and back in.`);
}

main().catch(error => {
  console.error(error.message || error);
  process.exit(1);
});
