'use strict';

/**
 * Gives (or removes) OrbitLearn admin access. An admin needs two things:
 *   1. the Firebase Auth custom claim admin: true (only this script, run by the project owner, sets it), and
 *   2. an admin PIN, typed in the app each session before any admin or Review option appears.
 * The server checks both on every admin route; students can't turn admin tools on from the app.
 *
 * Usage (from the repo root, after `npm install` in functions/; uses
 * `gcloud auth application-default login` or GOOGLE_APPLICATION_CREDENTIALS):
 *   node scripts/set-admin.js --project first-project-6f4ed --email teacher@example.com --pin
 *        grants admin and asks for a 6–12 digit PIN (typed hidden, never on the command line)
 *   node scripts/set-admin.js --project first-project-6f4ed --email teacher@example.com --pin-only
 *        changes the PIN of an existing admin (signs out every unlocked device)
 *   node scripts/set-admin.js --project first-project-6f4ed --email teacher@example.com --remove
 *   node scripts/set-admin.js --project first-project-6f4ed --list
 * After a new grant the person must sign out and back in (or wait up to an hour) for it to reach the app.
 */

const path = require('path');

const root = path.join(__dirname, '..');
const { initializeApp } = require(path.join(root, 'functions', 'node_modules', 'firebase-admin', 'lib', 'app'));
const { getAuth } = require(path.join(root, 'functions', 'node_modules', 'firebase-admin', 'lib', 'auth'));
const adminAccess = require(path.join(root, 'functions', 'content', 'adminAccess'));

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

/** Reads a line from the terminal without echoing it. */
function askHidden(question) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    if (!input.isTTY) return reject(new Error('Run this in an interactive terminal so the PIN can be typed hidden.'));
    process.stdout.write(question);
    input.setRawMode(true);
    input.resume();
    input.setEncoding('utf8');
    let value = '';
    const onData = chars => {
      for (const char of chars) {
        if (char === '\r' || char === '\n') {
          input.setRawMode(false);
          input.pause();
          input.removeListener('data', onData);
          process.stdout.write('\n');
          return resolve(value);
        }
        if (char === '\u0003') {
          process.stdout.write('\n');
          process.exit(130);
        }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else value += char;
      }
    };
    input.on('data', onData);
  });
}

async function askPin() {
  const pin = await askHidden('New admin PIN (6–12 digits): ');
  if (!adminAccess.PIN_PATTERN.test(pin)) throw new Error('The PIN must be 6 to 12 digits.');
  if (/^(\d)\1+$/.test(pin) || '0123456789012'.includes(pin) || '9876543210987'.includes(pin)) {
    throw new Error('Pick a PIN that isn\'t all one digit or a simple sequence.');
  }
  if (await askHidden('Type it again: ') !== pin) throw new Error('The two PINs don\'t match.');
  return pin;
}

async function listAdmins(auth) {
  let pageToken;
  const admins = [];
  do {
    const page = await auth.listUsers(1000, pageToken);
    page.users.filter(user => user.customClaims?.admin === true).forEach(user => admins.push(user));
    pageToken = page.pageToken;
  } while (pageToken);
  if (!admins.length) return console.log('No admins yet.');
  for (const user of admins) {
    const { pinSet } = await adminAccess.status(user.uid);
    console.log(`${user.email || user.uid}${pinSet ? '' : '  (no PIN yet: admin tools stay locked)'}`);
  }
}

async function main() {
  const projectId = argValue('--project');
  if (!projectId) throw new Error('Pass --project <firebase project id>.');
  const auth = getAuth(initializeApp({ projectId }));
  if (process.argv.includes('--list')) return listAdmins(auth);

  const email = argValue('--email');
  if (!email) throw new Error('Pass --email <the admin\'s sign-in email>.');
  const user = await auth.getUserByEmail(email);

  if (process.argv.includes('--remove')) {
    const claims = { ...(user.customClaims || {}) };
    delete claims.admin;
    await auth.setCustomUserClaims(user.uid, claims);
    await adminAccess.removePin(user.uid);
    await auth.revokeRefreshTokens(user.uid);
    return console.log(`${email}: admin removed, PIN deleted and signed out everywhere.`);
  }

  const pinOnly = process.argv.includes('--pin-only');
  if (pinOnly && user.customClaims?.admin !== true) throw new Error(`${email} isn't an admin yet. Use --pin instead of --pin-only.`);
  const pin = process.argv.includes('--pin') || pinOnly ? await askPin() : null;
  if (!pinOnly) await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), admin: true });
  if (pin) await adminAccess.setPin(user.uid, pin);
  if (pinOnly) return console.log(`${email}: PIN changed. Every unlocked device has to enter the new PIN.`);
  console.log(`${email}: admin granted${pin ? ' with a PIN' : ''}. Ask them to sign out and back in.`);
  if (!pin) console.log('No PIN set yet, so admin tools stay locked: run again with --pin-only to set one.');
}

main().catch(error => {
  console.error(error.message || error);
  process.exit(1);
});
