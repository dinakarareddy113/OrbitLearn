'use strict';

/**
 * Safely deletes all Firebase Authentication test users in project `first-project-6f4ed`
 * EXCEPT `csdinakarareddy@gmail.com`.
 *
 * Usage (PowerShell):
 *   $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\path\to\service-account-key.json"
 *   node scratch\cleanup_test_users.js
 */

const path = require('path');
const admin = require(path.join(__dirname, '..', 'functions', 'node_modules', 'firebase-admin'));

const KEEP_EMAIL = 'csdinakarareddy@gmail.com';
const PROJECT_ID = 'first-project-6f4ed';

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('ERROR: Set GOOGLE_APPLICATION_CREDENTIALS to your Firebase service account JSON key first.');
  console.error('Example: $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\\Users\\csdin\\Downloads\\first-project-6f4ed-firebase-adminsdk.json"');
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: PROJECT_ID
});

async function run() {
  const uidsToDelete = [];
  let keptCount = 0;
  let nextPageToken;

  do {
    const result = await admin.auth().listUsers(1000, nextPageToken);
    for (const user of result.users) {
      const email = String(user.email || '').trim().toLowerCase();
      if (email === KEEP_EMAIL) {
        keptCount++;
        console.log(`KEEPING: ${user.email} (${user.uid})`);
      } else {
        uidsToDelete.push(user.uid);
      }
    }
    nextPageToken = result.pageToken;
  } while (nextPageToken);

  if (keptCount === 0) {
    console.error(`SAFETY ABORT: Protected account ${KEEP_EMAIL} was not found. No users deleted.`);
    process.exit(1);
  }

  console.log(`Deleting ${uidsToDelete.length} test user(s)...`);
  let totalDeleted = 0;
  for (let i = 0; i < uidsToDelete.length; i += 1000) {
    const batch = uidsToDelete.slice(i, i + 1000);
    const res = await admin.auth().deleteUsers(batch);
    totalDeleted += res.successCount;
    if (res.failureCount > 0) {
      console.warn(`Failed to delete ${res.failureCount} user(s):`, res.errors);
    }
  }

  console.log(`Done! Deleted ${totalDeleted} test users. Kept ${keptCount} account (${KEEP_EMAIL}).`);
}

run().catch(err => {
  console.error('Cleanup failed:', err);
  process.exit(1);
});
