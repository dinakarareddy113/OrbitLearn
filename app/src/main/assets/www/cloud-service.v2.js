(function () {
  'use strict';

  const config = window.ORBIT_CONFIG || {};
  const storageKeys = { auth: 'orbitCloudAuth', sessionId: 'orbitActiveSessionId' };

  function generateSessionId() {
    return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function getLocalSessionId() {
    try { return localStorage.getItem(storageKeys.sessionId) || ''; } catch (_) { return ''; }
  }

  function setLocalSessionId(sid) {
    try {
      if (sid) localStorage.setItem(storageKeys.sessionId, sid);
      else localStorage.removeItem(storageKeys.sessionId);
    } catch (_) {}
  }

  function parseSessionIdFromPhotoUrl(photoUrl) {
    const m = String(photoUrl || '').match(/^https:\/\/orbitlearn\.in\/s\/(sess_[A-Za-z0-9_]+)$/);
    return m ? m[1] : '';
  }

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch (_) { return fallback; }
  }

  function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

  function enabled() {
    return Boolean(config.cloudEnabled && config.apiBase && config.firebaseApiKey);
  }

  function auth() { return read(storageKeys.auth, null); }

  async function firebaseAuth(path, payload) {
    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${path}?key=${encodeURIComponent(config.firebaseApiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) {
      const message = result.error?.message || 'Authentication failed';
      if (/API keys are not supported|API key not valid|INVALID_API_KEY/i.test(message)) {
        throw new Error('Firebase Web API key is invalid. Check app/config.js and use the Firebase Web API key, not a Gemini key or OAuth token.');
      }
      throw new Error(message);
    }
    const existing = auth() || {};
    const session = {
      idToken: result.idToken || existing.idToken,
      refreshToken: result.refreshToken || existing.refreshToken,
      uid: result.localId || existing.uid,
      email: result.email || existing.email || payload.email
    };
    if (!session.idToken) throw new Error('Authentication did not return a login token. Please try again.');
    write(storageKeys.auth, session);
    return session;
  }

  async function sendEmailVerification(studentName = '') {
    if (!enabled()) throw new Error('Cloud verification requires live mode.');
    const session = auth();
    if (!session?.idToken) throw new Error('Sign in first to send a verification email.');

    // 1. Try branded sender Cloud Function (OrbitLearn <noreply@orbitlearn.in>) first
    if (config.emailVerifyEndpoint) {
      try {
        const brandedResp = await fetch(config.emailVerifyEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.idToken}`
          },
          body: JSON.stringify({ name: studentName || '' })
        });
        if (brandedResp.ok) return true;
      } catch (_) {
        // Gracefully fall back to Firebase Auth default email if branded endpoint is not yet deployed
      }
    }

    // 2. Fallback to Firebase Auth verification email with orbitlearn.in continueUrl
    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(config.firebaseApiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestType: 'VERIFY_EMAIL',
        idToken: session.idToken,
        continueUrl: 'https://orbitlearn.in/?verified=1'
      })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const code = String(result?.error?.message || '');
      if (/TOO_MANY_ATTEMPTS_TRY_LATER/i.test(code)) {
        throw new Error('Verification email already sent recently. Please check your inbox and spam folder.');
      }
      throw new Error(result?.error?.message || 'Could not send verification email.');
    }
    return true;
  }

  async function lookupAccount(retry = true) {
    if (!enabled()) return null;
    const session = auth();
    if (!session?.idToken) return null;
    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(config.firebaseApiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: session.idToken })
    });
    if (response.status === 400 && retry && session?.refreshToken) {
      try {
        await refreshToken();
        return lookupAccount(false);
      } catch (_) { return null; }
    }
    const result = await response.json().catch(() => null);
    const user = result?.users?.[0];
    if (!response.ok || !user) return null;
    return {
      uid: user.localId,
      email: user.email,
      displayName: user.displayName || '',
      emailVerified: user.emailVerified === true,
      activeSessionId: parseSessionIdFromPhotoUrl(user.photoUrl)
    };
  }

  async function registerActiveSession(sessionId = generateSessionId()) {
    const session = auth();
    if (!enabled() || !session?.idToken) return sessionId;
    setLocalSessionId(sessionId);
    try {
      await firebaseAuth('update', {
        idToken: session.idToken,
        photoUrl: `https://orbitlearn.in/s/${sessionId}`,
        returnSecureToken: true
      });
    } catch (_) {}
    return sessionId;
  }

  async function verifyActiveSession() {
    if (!enabled() || !isAuthenticated()) return { valid: true };
    const localSid = getLocalSessionId();
    if (!localSid) return { valid: true };
    const info = await lookupAccount();
    if (!info) return { valid: true }; // Offline or transient error: don't kick user out
    if (info.activeSessionId && info.activeSessionId !== localSid) {
      return { valid: false, reason: 'logged_in_elsewhere' };
    }
    return { valid: true, emailVerified: info.emailVerified };
  }

  async function authenticate(email, password, name) {
    if (!enabled()) throw new Error('Cloud mode is required for live OrbitLearn.');
    const sessionId = generateSessionId();
    try {
      const session = await firebaseAuth('signUp', { email, password, returnSecureToken: true });
      setLocalSessionId(sessionId);
      await firebaseAuth('update', {
        idToken: session.idToken,
        displayName: name || email.split('@')[0],
        photoUrl: `https://orbitlearn.in/s/${sessionId}`,
        returnSecureToken: true
      });
      await sendEmailVerification().catch(() => {});
      return { ...auth(), isNewUser: true, emailVerified: false, activeSessionId: sessionId };
    } catch (error) {
      const message = String(error.message || '');
      if (!/EMAIL_EXISTS/i.test(message)) throw error;
      try {
        const session = await firebaseAuth('signInWithPassword', { email, password, returnSecureToken: true });
        await registerActiveSession(sessionId);
        const info = await lookupAccount();
        return { ...auth(), isNewUser: false, emailVerified: Boolean(info?.emailVerified), activeSessionId: sessionId };
      } catch (signinError) {
        if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/i.test(String(signinError.message || ''))) {
          throw new Error('This email is already registered. Please enter the correct password.');
        }
        throw signinError;
      }
    }
  }

  async function sendPasswordReset(email) {
    if (!enabled()) throw new Error('Password recovery is not available because cloud authentication is not configured.');
    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(config.firebaseApiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestType: 'PASSWORD_RESET', email: email.trim() })
    });
    const result = await response.json().catch(() => null);
    if (response.ok || /EMAIL_NOT_FOUND|USER_NOT_FOUND/i.test(result?.error?.message || '')) return;

    const code = String(result?.error?.message || '');
    if (/OPERATION_NOT_ALLOWED/i.test(code)) throw new Error('Password reset is disabled. Enable Email/Password in Firebase Authentication.');
    if (/INVALID_EMAIL|MISSING_EMAIL/i.test(code)) throw new Error('Enter a valid email address.');
    if (/API_KEY_INVALID|INVALID_API_KEY|API key not valid/i.test(code)) throw new Error('The Firebase API key is invalid. Check app/config.js.');
    if (/TOO_MANY_ATTEMPTS_TRY_LATER/i.test(code)) throw new Error('Too many reset attempts. Wait a while and try again.');
    throw new Error('Could not send reset instructions. Check your connection and try again.');
  }

  async function refreshToken() {
    const session = auth();
    if (!enabled() || !session?.refreshToken) return session;
    const response = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(config.firebaseApiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: session.refreshToken })
    });
    const result = await response.json();
    if (!response.ok) throw new Error('Your session has expired. Please sign in again.');
    const updated = { ...session, idToken: result.id_token, refreshToken: result.refresh_token, uid: result.user_id };
    write(storageKeys.auth, updated);
    return updated;
  }

  async function api(path, options = {}, retry = true) {
    if (!enabled()) throw new Error('Cloud backend is not enabled.');
    const session = auth();
    if (!session?.idToken && !session?.refreshToken) throw new Error('Please sign in again before using cloud features.');
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (session?.idToken) headers.Authorization = `Bearer ${session.idToken}`;
    const response = await fetch(`${String(config.apiBase).replace(/\/$/, '')}${path}`, { ...options, headers });
    if (response.status === 401 && retry && session?.refreshToken) {
      await refreshToken();
      return api(path, options, false);
    }
    const result = response.status === 204 ? null : await response.json();
    if (!response.ok) throw new Error(result?.error || 'Cloud request failed');
    return result;
  }

  // Firestore REST returns typed values ({ stringValue }, { mapValue: { fields } }, ...); turn them into plain JSON.
  function decodeFirestoreValue(value) {
    if (!value || typeof value !== 'object') return null;
    if ('stringValue' in value) return value.stringValue;
    if ('integerValue' in value) return Number(value.integerValue);
    if ('doubleValue' in value) return Number(value.doubleValue);
    if ('booleanValue' in value) return value.booleanValue;
    if ('nullValue' in value) return null;
    if ('timestampValue' in value) return value.timestampValue;
    if ('referenceValue' in value) return value.referenceValue;
    if ('bytesValue' in value) return value.bytesValue;
    if ('geoPointValue' in value) return value.geoPointValue;
    if ('arrayValue' in value) return (value.arrayValue.values || []).map(decodeFirestoreValue);
    if ('mapValue' in value) return decodeFirestoreFields(value.mapValue.fields);
    return null;
  }

  function decodeFirestoreFields(fields) {
    const result = {};
    Object.entries(fields || {}).forEach(([key, value]) => { result[key] = decodeFirestoreValue(value); });
    return result;
  }

  /**
   * Reads one Firestore document as the signed-in student. firestore.rules decide access, so Pro content
   * only comes back while the server says the student has Pro. Errors carry code 'not_pro' (403),
   * 'not_found' (404), 'signed_out' or 'unavailable'.
   */
  async function getFirestoreDocument(path, retry = true) {
    const fail = (code, message) => Object.assign(new Error(message), { code });
    if (!enabled() || !config.firebaseProjectId) throw fail('unavailable', 'Cloud backend is not enabled.');
    const session = auth();
    if (!session?.idToken && !session?.refreshToken) throw fail('signed_out', 'Please sign in again to open Pro content.');
    const url = `${config.firestoreBase || 'https://firestore.googleapis.com'}/v1/projects/${encodeURIComponent(config.firebaseProjectId)}/databases/(default)/documents/${path}`;
    let response;
    try {
      response = await fetch(url, { headers: session.idToken ? { Authorization: `Bearer ${session.idToken}` } : {} });
    } catch (_) {
      throw fail('unavailable', 'Could not reach OrbitLearn. Check your connection and try again.');
    }
    if (response.status === 401 && retry && session.refreshToken) {
      await refreshToken();
      return getFirestoreDocument(path, false);
    }
    if (response.status === 403) throw fail('not_pro', 'This content is part of OrbitLearn Pro.');
    if (response.status === 404) throw fail('not_found', 'This content is not available yet.');
    if (response.status === 401) throw fail('signed_out', 'Your session has expired. Please sign in again.');
    if (!response.ok) throw fail('unavailable', 'Could not load this content right now. Please try again.');
    const document = await response.json();
    return decodeFirestoreFields(document.fields);
  }

  async function paymentApi(path, options = {}, retry = true) {
    if (!enabled() || !config.paymentsBase) throw Object.assign(new Error('Secure checkout is not configured yet.'), { status: 0 });
    const session = auth();
    if (!session?.idToken && !session?.refreshToken) throw new Error('Please sign in again before checkout.');
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (session.idToken) headers.Authorization = `Bearer ${session.idToken}`;
    const response = await fetch(`${String(config.paymentsBase).replace(/\/$/, '')}${path}`, { ...options, headers });
    if (response.status === 401 && retry && session.refreshToken) {
      await refreshToken();
      return paymentApi(path, options, false);
    }
    const result = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error(result?.error || 'Secure checkout is temporarily unavailable.'), { status: response.status });
    return result;
  }

  // Textbook question banks (functions/index.js, orbitContent). Students only read what an admin
  // generated and published once, so nothing here triggers an AI call.
  async function contentApi(path, options = {}, retry = true) {
    if (!enabled() || !config.contentBase) throw Object.assign(new Error('Chapter questions are not available right now.'), { status: 0 });
    const session = auth();
    if (!session?.idToken && !session?.refreshToken) throw Object.assign(new Error('Please sign in again.'), { status: 401 });
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (session.idToken) headers.Authorization = `Bearer ${session.idToken}`;
    const adminSession = path.startsWith('/admin/') ? readAdminSession() : null;
    if (adminSession) headers['X-Orbit-Admin-Session'] = adminSession.token;
    const response = await fetch(`${String(config.contentBase).replace(/\/$/, '')}${path}`, { ...options, headers });
    const result = await response.json().catch(() => null);
    // A 401 with a code is the admin PIN lock (wrong PIN, locked tools), not an expired sign-in:
    // don't refresh and resend, or one wrong PIN would count twice.
    if (response.status === 401 && !result?.code && retry && session.refreshToken) {
      await refreshToken();
      return contentApi(path, options, false);
    }
    if (result?.code === 'admin_locked') {
      clearAdminSession();
      window.dispatchEvent(new CustomEvent('orbit-admin-locked'));
    }
    if (!response.ok) throw Object.assign(new Error(result?.error || 'Could not load chapter questions.'), { status: response.status, code: result?.code || '' });
    return result;
  }

  // The admin PIN session (POST /admin/unlock). Held in memory only: a reload, an app restart or a new
  // sign-in always starts with admin tools locked, and the admin has to ask for them again with the PIN.
  let adminSession = null;
  try { sessionStorage.removeItem('orbitAdminSession'); } catch (_) {} // left by an earlier version
  function readAdminSession() {
    if (adminSession?.token && adminSession.uid === auth()?.uid && Date.parse(adminSession.expiresAt) > Date.now()) return adminSession;
    return null;
  }
  function clearAdminSession() {
    adminSession = null;
  }

  /** Reads the admin claim from the signed-in token, for showing admin screens. The server checks it again. */
  function tokenClaims() {
    try {
      const payload = String(auth()?.idToken || '').split('.')[1];
      if (!payload) return {};
      return JSON.parse(decodeURIComponent(escape(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))));
    } catch (_) {
      return {};
    }
  }

  /** True when the signed-in account carries the admin claim. No network call; the server checks it again. */
  function isAdminAccount() {
    return enabled() && tokenClaims().admin === true;
  }

  /**
   * Admin status: { admin, unlocked, pinSet, lockedUntil }. Admin tools show only when unlocked with the PIN.
   * Students (no admin claim) get { admin: false } without any request to the server.
   * refresh: true first refreshes the sign-in token, to pick up a newly granted admin claim.
   */
  async function checkAdmin({ refresh = false } = {}) {
    if (!enabled() || !auth()?.refreshToken) return { admin: false, unlocked: false };
    if (refresh) {
      try { await refreshToken(); } catch (_) { /* keep the current token */ }
    }
    if (tokenClaims().admin !== true) {
      clearAdminSession();
      return { admin: false, unlocked: false };
    }
    if (!refresh && !readAdminSession()) return { admin: true, unlocked: false };
    try {
      const me = await contentApi('/admin/me');
      if (!me.unlocked) clearAdminSession();
      return { admin: true, unlocked: Boolean(me.unlocked), pinSet: Boolean(me.pinSet), lockedUntil: me.lockedUntil || null };
    } catch (_) {
      return { admin: true, unlocked: false };
    }
  }

  async function unlockAdmin(pin) {
    const result = await contentApi('/admin/unlock', { method: 'POST', body: JSON.stringify({ pin: String(pin || '') }) });
    adminSession = { token: result.token, expiresAt: result.expiresAt, uid: auth()?.uid };
    return result;
  }

  async function lockAdmin() {
    try {
      if (readAdminSession()) await contentApi('/admin/lock', { method: 'POST', body: '{}' });
    } finally {
      clearAdminSession();
    }
  }

  const content = Object.freeze({
    chapters: () => contentApi('/chapters'),
    bank: chapterId => contentApi(`/banks/${encodeURIComponent(chapterId)}`),
    drawSet: chapterId => contentApi('/practice-sets', { method: 'POST', body: JSON.stringify({ chapterId }) }),
    listSets: chapterId => contentApi(`/practice-sets?chapterId=${encodeURIComponent(chapterId)}`),
    admin: Object.freeze({
      textbook: chapterId => contentApi(`/admin/textbooks/${encodeURIComponent(chapterId)}`),
      uploadTextbook: async (chapterId, file) => {
        if (!file) throw new Error('Choose the chapter PDF.');
        if (file.size > 20 * 1024 * 1024) throw new Error('PDFs over 20 MB: use scripts/upload-textbooks.js.');
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        return contentApi(`/admin/textbooks/${encodeURIComponent(chapterId)}`, { method: 'POST', body: JSON.stringify({ data }) });
      },
      jobs: chapterId => contentApi(`/admin/jobs${chapterId ? `?chapterId=${encodeURIComponent(chapterId)}` : ''}`),
      job: jobId => contentApi(`/admin/jobs/${encodeURIComponent(jobId)}`),
      startJob: chapterId => contentApi('/admin/jobs', { method: 'POST', body: JSON.stringify({ chapterId }) }),
      saveQuestion: (jobId, questionId, fields) => contentApi(`/admin/jobs/${encodeURIComponent(jobId)}/questions/${encodeURIComponent(questionId)}`, { method: 'POST', body: JSON.stringify(fields) }),
      deleteQuestion: (jobId, questionId) => contentApi(`/admin/jobs/${encodeURIComponent(jobId)}/questions/${encodeURIComponent(questionId)}/delete`, { method: 'POST', body: '{}' }),
      addQuestion: (jobId, fields) => contentApi(`/admin/jobs/${encodeURIComponent(jobId)}/questions`, { method: 'POST', body: JSON.stringify(fields) }),
      acceptMismatch: (jobId, key, accepted = true) => contentApi(`/admin/jobs/${encodeURIComponent(jobId)}/mismatches/accept`, { method: 'POST', body: JSON.stringify({ key, accepted }) }),
      publish: jobId => contentApi(`/admin/jobs/${encodeURIComponent(jobId)}/publish`, { method: 'POST', body: '{}' }),
      retry: jobId => contentApi(`/admin/jobs/${encodeURIComponent(jobId)}/retry`, { method: 'POST', body: '{}' })
    })
  });

  // OrbitLearn Pro billing (functions/index.js, orbitBilling). The server is the only judge of Pro: it
  // grants the Launch Pass once per account and confirms every Razorpay payment before unlocking.
  function getBillingEntitlement() {
    return paymentApi('/entitlement', { method: 'GET' });
  }

  /** Starts the free Launch Pass. Safe to call again: the server grants it once per account. */
  function startBillingTrial() {
    return paymentApi('/trial', { method: 'POST', body: '{}' });
  }

  /** One-time +2 days on the Launch Pass for joining the Pro waitlist. */
  function claimWaitlistBonus() {
    return paymentApi('/trial/waitlist-bonus', { method: 'POST', body: '{}' });
  }

  /** Creates (or reuses) a Razorpay subscription for this account: { subscriptionId, keyId, plan, prefill }. */
  async function createRazorpaySubscription() {
    const result = await paymentApi('/razorpay/subscription', { method: 'POST', body: '{}' });
    if (!/^sub_[A-Za-z0-9]+$/.test(result?.subscriptionId || '') || !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(result?.keyId || '')) {
      throw new Error('Secure checkout is not set up correctly yet. Please try again later.');
    }
    return result;
  }

  /** Sends Razorpay Checkout's response to the server, which checks the signature and the subscription. */
  function verifyRazorpayPayment(response) {
    const body = {
      razorpay_payment_id: response?.razorpay_payment_id,
      razorpay_subscription_id: response?.razorpay_subscription_id,
      razorpay_signature: response?.razorpay_signature
    };
    return paymentApi('/razorpay/verify', { method: 'POST', body: JSON.stringify(body) });
  }

  /** Stops renewal; Pro stays until the end of the period already paid for. */
  function cancelRazorpaySubscription() {
    return paymentApi('/razorpay/cancel', { method: 'POST', body: '{}' });
  }

  /** Hands a Google Play purchase token to the server, which checks it with Google and links it to this account. */
  function verifyPlayPurchase(purchaseToken) {
    return paymentApi('/play/verify', { method: 'POST', body: JSON.stringify({ purchaseToken, productId: 'orbit_pro_monthly' }) });
  }

  async function saveProfile(profile) {
    if (!enabled()) return profile;
    return api('/v1/profile', { method: 'PUT', body: JSON.stringify(profile) });
  }

  async function loadProgress() {
    if (!enabled()) return null;
    return api('/v1/progress');
  }

  async function saveProgress(progress) {
    if (!enabled()) return progress;
    return api('/v1/progress', { method: 'PUT', body: JSON.stringify(progress) });
  }

  async function createChapterRequest(input) {
    if (!input?.source?.storagePath && !input?.sourceUrl) throw new Error('Upload the exact textbook chapter source before generating.');
    return api('/v1/chapter-requests', { method: 'POST', body: JSON.stringify(input) });
  }

  async function uploadSource(file) {
    if (!file) return null;
    if (file.size > 10 * 1024 * 1024) throw new Error('Source file must be 10 MB or smaller.');
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    try {
      return await api('/v1/sources', { method: 'POST', body: JSON.stringify({ name: file.name, mimeType: file.type || 'application/pdf', data }) });
    } catch (error) {
      if (/bucket does not exist|specified bucket/i.test(error.message || '')) {
        throw new Error('Firebase Storage bucket is not configured for the live backend. Enable Storage for this Firebase project and redeploy Functions before uploading chapter PDFs.');
      }
      throw error;
    }
  }

  async function listRequests(admin = false) {
    if (!enabled()) return [];
    return api(admin ? '/v1/admin/requests' : '/v1/chapter-requests');
  }

  async function reviewRequest(id, action, questions) {
    return api(`/v1/admin/requests/${encodeURIComponent(id)}/${action}`, { method: 'POST', body: JSON.stringify({ questions }) });
  }

  async function getBank(id, count) {
    return api(`/v1/question-banks/${encodeURIComponent(id)}?count=${encodeURIComponent(count || '')}`);
  }

  function signOut() {
    localStorage.removeItem(storageKeys.auth);
    clearAdminSession();
    setLocalSessionId('');
  }
  function isAuthenticated() { return Boolean(auth()?.idToken); }

  async function deleteAccount() {
    if (!enabled()) return;
    const session = auth();
    if (!session?.idToken) return;
    try {
      await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${encodeURIComponent(config.firebaseApiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: session.idToken })
      });
    } catch (e) {
      console.warn('Failed to delete Firebase account:', e);
    } finally {
      localStorage.removeItem(storageKeys.auth);
    }
  }

  window.OrbitCloud = Object.freeze({ enabled: enabled(), isAuthenticated, authenticate, sendEmailVerification, lookupAccount, registerActiveSession, verifyActiveSession, getLocalSessionId, sendPasswordReset, saveProfile, loadProgress, saveProgress, createChapterRequest, uploadSource, listRequests, reviewRequest, getBank, getBillingEntitlement, startBillingTrial, claimWaitlistBonus, createRazorpaySubscription, verifyRazorpayPayment, cancelRazorpaySubscription, verifyPlayPurchase, getFirestoreDocument, content, checkAdmin, isAdminAccount, unlockAdmin, lockAdmin, tokenClaims, signOut, deleteAccount });
})();
