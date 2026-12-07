# OrbitLearn Cloud Functions

Billing, textbook question banks and email functions (region `asia-south1`, Node 22).

| Function | Trigger | Purpose |
|---|---|---|
| `orbitBilling` | HTTPS | Pro status, Launch Pass, Razorpay checkout, Play purchase verification |
| `orbitRazorpayWebhook` | HTTPS | Razorpay subscription webhooks |
| `orbitPlayNotifications` | Pub/Sub `play-billing-rtdn` | Google Play real-time developer notifications |
| `orbitSendVerificationEmail` | HTTPS | Branded verification email (`templates/verifyEmail.html`) through Resend |
| `orbitContent` | HTTPS | Class 10 chapter catalog, free Set 1, Pro practice sets, admin build / review / publish |
| `orbitContentWorker` | Cloud Tasks | Runs one part of an admin-started question generation job (the only Claude API caller) |

The app's older API (`config.apiBase`, the `api` function: profile, progress, math blackboard, and the legacy chapter-request flow) is deployed separately and its source is not in this repository. Class 10 question generation now runs here (`orbitContent`, see "Textbook question banks"); students no longer generate from their own PDFs.

## OrbitLearn Pro

One plan: **₹75/month**, a recurring subscription.

- **Web:** Razorpay Subscriptions (UPI AutoPay, cards, e-mandates).
- **Android:** Google Play Billing, product `orbit_pro_monthly` (Play policy requires Play Billing for digital content in Play-distributed apps).
- **Launch Pass:** 3 free days, granted by the server once per account, plus a one-time +2 day waitlist bonus.

Code lives in `billing/`:

| File | What it does |
|---|---|
| `entitlements.js` | The single place that decides Pro access; trial grant; idempotent event handling |
| `razorpay.js` | Create/reuse subscription, verify checkout signature, cancel, webhook sync |
| `play.js` | Verify and acknowledge Play purchases, handle real-time notifications |

### Data (Firestore)

`orbitBillingEntitlements/{uid}`, written only by these functions:

```
trial:    { startedAt, endsAt, bonusGranted }
razorpay: { subscriptionId, status, currentPeriodEnd, cancelAtPeriodEnd, ... }
play:     { purchaseTokenHash, status, currentPeriodEnd, autoRenewing, ... }
proActiveUntil: timestamp   // latest end across all three; null if never had Pro
```

Pro is active while `proActiveUntil` is in the future. Server-only bookkeeping: `orbitBillingEvents` (processed webhook/notification ids), `orbitRazorpaySubscriptions` (subscription → uid), `orbitPlayPurchases` (sha256(token) → uid). `firestore.rules` lets a student read only their own entitlement and blocks every client write.

Every provider event triggers a fresh read of the subscription from Razorpay or Google, so late, repeated or out-of-order events cannot leave a wrong state, and an event about an older subscription never overwrites a newer one.

### HTTP API (`orbitBilling`)

All routes need `Authorization: Bearer <Firebase ID token>`.

| Route | Body | Returns |
|---|---|---|
| `GET /entitlement` | | Pro status (below) |
| `POST /trial` | | `{ started, ...status }` (starts the Launch Pass once) |
| `POST /trial/waitlist-bonus` | | `{ granted, ...status }` |
| `POST /razorpay/subscription` | | `{ subscriptionId, keyId, plan, prefill }` for Razorpay Checkout |
| `POST /razorpay/verify` | Checkout's `razorpay_payment_id`, `razorpay_subscription_id`, `razorpay_signature` | status |
| `POST /razorpay/cancel` | | status (cancels at the end of the paid month) |
| `POST /play/verify` | `{ purchaseToken, productId: "orbit_pro_monthly" }` | status |

Status: `{ active, source: "trial"|"razorpay"|"play"|null, proActiveUntil, paidActive, trial: {...}, subscription: {...}, plan, playAccountId }`. The Android app must pass `playAccountId` to `BillingFlowParams.Builder.setObfuscatedAccountId(...)`; purchases without it are rejected, which binds each Play purchase to one OrbitLearn account.

The Android WebView sends `Origin: null`. It may call `/entitlement`, `/trial`, `/trial/waitlist-bonus` and `/play/verify`, but not the Razorpay routes.

### Checking Pro from other code

- Inside Cloud Functions: `require("./billing/entitlements").getEntitlement(uid)` → `.active`.
- Firestore rules (step 3, premium content): `get(/databases/$(database)/documents/orbitBillingEntitlements/$(request.auth.uid)).data.proActiveUntil > request.time`.
- The separate `api` backend: read `orbitBillingEntitlements/{uid}` with the Admin SDK and compare `proActiveUntil` with now, or call `GET /entitlement` with the student's ID token.

## Setup

### 1. Razorpay (test mode first)

1. In the Razorpay Dashboard (Test Mode), create a **Plan**: period monthly, interval 1, amount ₹75. Copy its id (`plan_...`).
2. **Account & Settings → API Keys**: generate a test key pair.
3. **Webhooks → Add**: URL `https://asia-south1-first-project-6f4ed.cloudfunctions.net/orbitRazorpayWebhook`, set a webhook secret, and select every `subscription.*` event (activated, charged, pending, halted, cancelled, completed, updated, paused, resumed).
4. Store the values. Enter secrets only at the CLI prompt, never in code or chat:

   ```powershell
   firebase functions:secrets:set RAZORPAY_KEY_ID
   firebase functions:secrets:set RAZORPAY_KEY_SECRET
   firebase functions:secrets:set RAZORPAY_WEBHOOK_SECRET
   ```

   and set the plan id in `functions/.env` (not a secret):

   ```
   RAZORPAY_PLAN_ID=plan_XXXXXXXXXXXX
   ```

Repeat with live keys and a live plan when launching.

### 2. Google Play

1. Play Console → **Monetize → Subscriptions**: create product `orbit_pro_monthly` with a monthly base plan at ₹75.
2. **Users and permissions**: invite the Cloud Functions service account (`<project-number>-compute@developer.gserviceaccount.com`) with *View financial data* and *Manage orders and subscriptions*.
3. Deploying the functions creates the Pub/Sub topic `play-billing-rtdn`. In Google Cloud → Pub/Sub, grant `google-play-developer-notifications@system.gserviceaccount.com` the *Pub/Sub Publisher* role on it.
4. Play Console → **Monetization setup → Real-time developer notifications**: topic `projects/first-project-6f4ed/topics/play-billing-rtdn`, then *Send test notification*.

Play purchases can only be tested from a build uploaded to a Play testing track with license testers.

### 3. Deploy

Every secret a function declares must exist before deploying it (`RESEND_API_KEY` too, for the email function).

```powershell
firebase functions:secrets:set RESEND_API_KEY
firebase deploy --only functions,firestore:rules
```

`ORBITLEARN_APP_URL` defaults to `https://orbitlearn.in`; set it in `functions/.env` if the web app is hosted elsewhere.

## The app's paywall (web)

`app/src/main/assets/www` uses only the server's answer for Pro:

- **Sign-in:** the app calls `GET /entitlement`. If the account has never had a Launch Pass and isn't paying, it calls `POST /trial`, which the server grants once per account. Nothing about the trial is stored in the browser.
- **Paywall:** `#proModal` has three views:
  - The waitlist, while `ENABLE_PAYMENTS` is `false` in `config.js`. "Notify me" calls `POST /trial/waitlist-bonus` for the one-time +2 days.
  - Checkout, when payments are on: ₹75/month only.
  - Subscription status, for paying students. It has a two-tap "Cancel auto-renewal" that calls `POST /razorpay/cancel`.
- **Checkout:** `POST /razorpay/subscription`, then Razorpay Checkout (`checkout.razorpay.com/v1/checkout.js`, loaded only when the student taps Subscribe), then `POST /razorpay/verify`. If that check fails or comes too early, the app re-reads `/entitlement` for about 15 seconds while the webhook arrives. "Restore Purchases" re-reads `/entitlement`.
- **Android app:** Subscribe opens Google Play through `PlayBillingBridge.java` (Play Billing Library 9.1), exposed to the page as `window.OrbitAndroidBilling`.
  - The purchase carries the server's `playAccountId` as `obfuscatedAccountId`. The bridge only passes the purchase token to the page, the page sends it to `POST /play/verify`, and the server checks it with Google, binds it to the student and acknowledges it. The app never unlocks Pro by itself.
  - **Restore Purchases** and every app start (while not paid, payments on) re-send this Play account's OrbitLearn purchases, so a purchase is linked even if the app closed before it was confirmed. Play acknowledges nothing for 3 days before refunding, so this matters.
  - Play subscribers get "Manage in Google Play" instead of a cancel button. Students who paid with Razorpay on the website are told to cancel there; the app's origin can't call the Razorpay routes.
  - The bridge only answers pages from the bundled app (`file:///android_asset/www/`).
- **Question generation:** admin-only, once per chapter (🛠 Build, see "Textbook question banks"). Students study the published Set 1 free; Pro students draw practice sets of 15 and can use the voice explanation. Free students see the paywall for both.

### Turning payments on

Payments on the website and in the Android app share the `ENABLE_PAYMENTS` switch, so set up both providers before turning it on.


1. Finish **Setup** above (Razorpay plan, secrets, `RAZORPAY_PLAN_ID`, webhook) and deploy the functions.
2. Make a test-mode payment on the live site with Razorpay test keys. Check that `orbitBillingEntitlements/{uid}` gets a `razorpay` block and a future `proActiveUntil`, and that the webhook shows as delivered in the Razorpay dashboard.
3. Set `ENABLE_PAYMENTS: true` in `app/src/main/assets/www/config.js`, bump `config.js?v=` in `index.html`, and deploy Hosting. Switch to live keys when ready.

**Testing Google Play purchases** needs a release-signed build of `com.orbitlearn.education` uploaded to an internal testing track, with your Google account added as a license tester in Play Console. Debug builds (`com.orbitlearn.education.preview`) aren't on Play, so their Subscribe button reports that Pro isn't available.

Locally, `?payments=1` (localhost or debug builds only) shows the checkout paywall, and `?screen=pro_pdf` opens it with the PDF copy.

## Pro content

Pro past papers and "Important" question sets are not shipped in the app or website. Their source of truth is `content/premium/` in this repo (not served by Hosting, not packaged in the APK):

| File | Firestore collection | Contents |
|---|---|---|
| `content/premium/past-papers.json` | `premiumPastPapers/{paperId}` | 20 papers (2015–2024) with questions and step-by-step solutions |
| `content/premium/important-questions.json` | `premiumImportantSets/{subject-chN}` (e.g. `mathematics-ch1`) | Pro questions per chapter |

The free sample paper (`cbse-2024-math`) and the textbook exercises stay in the bundle. `past-papers.js` keeps a catalogue entry for every Pro paper (`premium: true`, `questions: []`) so locked cards still render.

`firestore.rules` allow a single-document `get` only when the student's `orbitBillingEntitlements/{uid}.proActiveUntil` is in the future; listing and writing are blocked. The app reads them with the student's Firebase ID token through `premium-content.js` and keeps them in memory only.

To publish changes, edit the JSON and run from the repo root (it writes every document and deletes ones no longer in the JSON):

```powershell
node scripts/upload-premium-content.js --project first-project-6f4ed --dry-run
node scripts/upload-premium-content.js --project first-project-6f4ed
```

It uses Application Default Credentials (`gcloud auth application-default login`, or `GOOGLE_APPLICATION_CREDENTIALS` pointing to a service-account key kept outside the repo).

## Textbook question banks (`content/`)

Generate once, serve many. Class 10 Mathematics, Science and Social Science chapters (`content/syllabus/class10.json`, 48 chapters) are built from the NCERT PDFs by an admin, once each. Students only read what was published, so **studying never calls Claude and costs nothing in AI usage**.

| What | Where | Who reads it |
|---|---|---|
| Chapter PDF | Storage `textbooks/cbse/10/<subject>/<book>-ch<N>.pdf` | the worker only (`storage.rules` deny all) |
| Drafts | `contentJobs/{jobId}` + `questions/{id}` | admins, through `orbitContent` |
| **Set 1**: every textbook exercise question, in order, with worked solutions | `questionBanks/{chapterId}` (+ `chunks/`) | any signed-in student, through `orbitContent` |
| **Pro pool**: CBSE board-pattern questions from the whole chapter, as many as each section supports (no fixed number) | `premiumQuestionPools/{chapterId}` (+ `chunks/`) | Pro students, 15 unseen questions at a time |
| Sets a student has drawn | `practiceProgress/{uid}/chapters/{chapterId}` | the student (read) |

**Generation** (`content/jobs.js`, one Cloud Task per part, each retried on its own up to 3 times):
1. *Map* the chapter: exercise headings with every question number, and the topic list.
2. *Copy* each exercise block exactly (all sub-parts, no cap) with step-by-step solutions.
3. *Verify* Set 1: a second, independent read of the PDF lists every exercise question; `content/verify.js` compares it with Set 1 and lists anything missing, extra, out of order or reworded. **Publishing is blocked** until each difference is fixed, or accepted by the admin after checking the PDF. Edits re-run this comparison for free.
4. *Pro pool* in batches of 25 across the chapter's topics (MCQ, assertion–reason, 2/3/5-mark, case-based).
5. *Check answers*: every question is re-solved; disagreements are flagged for the reviewer.

Claude calls (`content/generator.js`): `claude-opus-5-5`, `effort: "high"`, structured outputs (zod), streaming, the PDF as a cached `document` block, and the server-side refusal fallback (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`). There is no fixed number of questions: Set 1 is every exercise question in the PDF (long exercises are copied 12 questions per call so nothing is cut off), and the chapter map sets each section's Pro question count from how much it teaches. Cost therefore follows the chapter's length; the admin panel shows the real figure from the API's usage numbers. Run `scripts/try-generate.js` on a chapter first to see it. Generated SVG figures and tables are cleaned on the server (`content/sanitize.js`) before anyone sees them.

### Running it

1. Sign in to the [Claude Console](https://platform.claude.com/), create an API key, and store it as a secret (type it at the prompt; never put it in code):
   ```powershell
   firebase functions:secrets:set ANTHROPIC_API_KEY
   ```
2. Enable Cloud Storage for the project (Firebase console › Storage) and the Cloud Tasks API (`gcloud services enable cloudtasks.googleapis.com`).
3. Deploy: `firebase deploy --only functions,firestore,storage` (rules, indexes, `orbitContent`, `orbitContentWorker`).
   If starting a job fails with a Cloud Tasks permission error, grant the functions' service account the *Cloud Tasks Enqueuer* role. The admin panel's "Open PDF" link needs *Service Account Token Creator* on that account; without it the link is hidden.
4. Make yourself an admin with a PIN, then sign out and back in. The script asks for the PIN (6–12 digits) with hidden typing; it is stored only as a hash:
   ```powershell
   node scripts/set-admin.js --project first-project-6f4ed --email <your sign-in email> --pin
   ```
   Admin tools (🛠 Build, Review, Publish) stay hidden even for an admin until the PIN is entered: tap the OrbitLearn logo 5 times in the app and type it. They are on demand only: every sign-in, app start or reload begins with them hidden, and they stay on only until **🔒 Lock admin** (or 5 more taps), signing out or closing the app (12 hours at most). Five wrong PINs lock it for 15 minutes. For students the taps do nothing. The server checks the admin claim and the PIN session on every admin route, so changing the app can't get around it. Change a PIN with `--pin-only` (this signs out every unlocked device); `--remove` takes admin away, deletes the PIN and signs the account out everywhere.
5. Upload the chapter PDFs, named as `node scripts/upload-textbooks.js --list` prints (e.g. `mathematics-ch4.pdf`, `history-ch2.pdf`):
   ```powershell
   node scripts/upload-textbooks.js --project first-project-6f4ed --dir "D:/NCERT/Class 10" --dry-run
   node scripts/upload-textbooks.js --project first-project-6f4ed --dir "D:/NCERT/Class 10"
   ```
   Or upload one at a time from the app: Class 10 subject › chapter › 🛠 Build › Upload PDF.

   **A whole book as one PDF** (for example Science, 282 pages): in the app, open any chapter of that book › 🛠 Build › **Split whole book into chapters**, and choose the file. The book is read and cut in the browser (`www/book-split.js`, pdf.js and pdf-lib): no AI call, no cost, and the whole book is never uploaded. Check the first and last page of each chapter, then **Split and upload** saves one PDF per chapter, and **Generate all** starts every chapter that has never been built (it asks first, because each build is billed once).
   - Chapters are found from the PDF's bookmarks, or from the chapter title on each chapter's first page.
   - Bookmarks are the exact way. A chapter ends on the page before the next bookmark that starts a part of the book: another chapter (also one the app does not list), "Section II", "Appendix", "Answers". Bookmarks inside a chapter ("1.1 …", "Exercise 1.1") are ignored.
   - Many NCERT PDFs store their fonts in a way a program cannot read (the words come out as symbols). The app says so. It then looks at page layout instead: in these books a chapter's first page reports all its text much larger than any other page. If the book has as many such pages as the subject has chapters, they are matched in order (check each with View). If not, the book is probably another edition: the app lists the chapter-like pages, and you pick each chapter's **first page** in the page viewer (View, then "Chapter start »"). Each last page fills in by itself and stops before the next chapter-like page, so a chapter the app does not list is never cut into its neighbour.
   - Use the current NCERT edition, from https://ncert.nic.in/textbook.php. NCERT gives each book as one PDF per chapter at `https://ncert.nic.in/textbook/pdf/<code>NN.pdf`, with `<code>ps.pdf` for the front pages. Upload those one chapter at a time (or all at once with `scripts/upload-textbooks.js`, after naming them as `--list` prints), or join them into one book and split it here. A joined book should carry a bookmark at the first page of every part; then every chapter below is found exactly.

     | Book | Code | NCERT chapters | In the app | What to know |
     |---|---|---|---|---|
     | Science | `jesc1` | 13, then `an` (answers) | 13 | Readable words. Heredity is 6 pages but 17 MB, close to the 20 MB upload limit. |
     | Mathematics | `jemh1` | 14, then `a1`, `a2` (appendices), `an` | 14 | The chapter files are saved encrypted (they open with no password and allow everything). They cannot be cut or joined as they are, and Claude's PDF reader is documented as not taking encrypted PDFs: use plain copies. The appendices open exactly like chapters, so without bookmarks Probability runs on to the end of the book. |
     | History | `jess3` | 5 | 5 | Chapters 1, 3 and 5 are each preceded by two section pages ("Section I …"). |
     | Geography | `jess1` | 7, then `a1` (appendix) | 7 | Chapter titles are pictures, so no chapter is found by title: bookmarks, or pick each first page. |
     | Political Science | `jess4` | 5 | 5 | |
     | Economics | `jess2` | 5 | 4 | Chapter 5, Consumer Rights, is not in the app's list: leave it out. |

     The NCERT server often cuts a download short. Compare each file's size with the size the server reports, and resume until they match.
   - The older Class 10 Science book has 16 chapters; the current one, and the app's list, has 13. From the older book, leave out Periodic Classification of Elements, Sources of Energy and Management of Natural Resources; its other chapters also still contain topics and exercise questions that were later removed.
   - Never upload a whole book as one chapter: every Claude call for that chapter would read the whole book. The one-chapter upload warns when a PDF has more than 60 pages.
6. In the app, open a Class 10 subject, tap **🛠 Build** on a chapter, then **Generate**. A chapter takes a few minutes, and the panel refreshes itself. Fix or accept each Set 1 difference from the textbook, check the flagged answers, then **Publish**.

If `orbitContent` can't be reached, the app falls back to its built-in chapter list, so the web app can go live before these functions do.

## Tests

`npm test` (in `functions/`) starts the Firebase Auth and Firestore emulators (project `demo-orbitlearn`, no cloud access) and runs `test/billing.test.js`, `test/book-split.test.js`, `test/content.test.js` and `test/premium.test.js` one after the other. `book-split.test.js` checks the whole-book splitter's chapter finder and page-range checks (no emulator needed). `content.test.js` runs whole generation jobs with a fake Claude client and in-memory Storage. It covers verification blocking publish, admin-only routes, the admin PIN (lockout after 5 wrong tries, students can't unlock), the free Set 1, Pro sets of 15 until the pool runs out, retrying a failed part, and checks that no student route ever calls Claude. They drive the real HTTP handlers with emulator sign-in tokens against fake Razorpay and Google Play APIs, publish `content/premium` with the upload script, and check the Firestore rules for billing data and Pro content. The Firestore emulator needs Java 21 or later on `PATH`.
