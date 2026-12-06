# OrbitLearn Stripe checkout

The Firebase Functions package adds a hosted Stripe Checkout flow for a one-time USD $10 OrbitLearn Pro purchase. Checkout Sessions are created on the server with a fixed product and amount. The server verifies Firebase ID tokens, Stripe webhook signatures, and the paid Checkout Session before writing an entitlement to Firestore.

## Configure and deploy

1. Make sure the Firebase project `first-project-6f4ed` has Cloud Functions on the Blaze plan, Cloud Firestore initialized, and Firebase Authentication enabled. Set `ORBITLEARN_APP_URL` to the HTTPS origin that hosts this app if it differs from `https://first-project-6f4ed.web.app`.
2. Install the Firebase CLI and deploy from the workspace root:

   ```powershell
   firebase functions:secrets:set STRIPE_SECRET_KEY
   firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
   firebase deploy --only functions:orbitBilling,functions:orbitBillingWebhook,hosting,firestore:rules
   ```

   Enter the Stripe secret key and webhook signing secret only in the CLI prompts. They are stored in Firebase Secret Manager and are never added to the app bundle.

3. In Stripe Workbench, create a webhook endpoint at `https://asia-south1-first-project-6f4ed.cloudfunctions.net/orbitBillingWebhook` and subscribe it to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `charge.refunded`. Save its signing secret as `STRIPE_WEBHOOK_SECRET`, then redeploy the two functions.

4. The web app calls `https://asia-south1-first-project-6f4ed.cloudfunctions.net/orbitBilling`. The available routes are `POST /checkout`, `POST /verify`, and authenticated `GET /entitlement`.

## Local development

For Firebase Emulator Suite use a local Stripe test secret and a matching Stripe CLI webhook secret in `functions/.secret.local`. Set `ORBITLEARN_APP_URL` to the local web origin (the default preview port is `http://127.0.0.1:4173`). Never use live Stripe keys in local development.

## Android distribution

The app's Android WebView does not launch Stripe Checkout. Google Play distribution of paid digital features generally requires Google Play Billing unless the app is eligible for and enrolled in an applicable alternative-billing program. The Stripe integration is enabled for the web app; add a compliant Android billing flow separately before enabling purchases in a Play-distributed build.
