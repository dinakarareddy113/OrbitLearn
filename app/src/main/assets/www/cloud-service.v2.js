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

  async function paymentApi(path, options = {}, retry = true) {
    if (!enabled() || !config.paymentsBase) throw new Error('Secure checkout is not configured yet.');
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
    if (!response.ok) throw new Error(result?.error || 'Secure checkout is temporarily unavailable.');
    return result;
  }

  async function createBillingCheckoutSession(options = {}) {
    const payload = options && typeof options === 'object' ? options : {};
    const result = await paymentApi('/checkout', { method: 'POST', body: JSON.stringify(payload) });
    let checkoutUrl;
    try { checkoutUrl = new URL(result?.checkoutUrl); } catch (_) {}
    if (checkoutUrl?.protocol !== 'https:' || checkoutUrl.hostname !== 'checkout.stripe.com') {
      throw new Error('Stripe did not return a valid secure Checkout link.');
    }
    return { checkoutUrl: checkoutUrl.href };
  }

  function verifyBillingCheckout(sessionId) {
    return paymentApi('/verify', { method: 'POST', body: JSON.stringify({ sessionId }) });
  }

  function getBillingEntitlement() {
    return paymentApi('/entitlement', { method: 'GET' });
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

  window.OrbitCloud = Object.freeze({ enabled: enabled(), isAuthenticated, authenticate, sendEmailVerification, lookupAccount, registerActiveSession, verifyActiveSession, getLocalSessionId, sendPasswordReset, saveProfile, loadProgress, saveProgress, createChapterRequest, uploadSource, listRequests, reviewRequest, getBank, createBillingCheckoutSession, verifyBillingCheckout, getBillingEntitlement, signOut, deleteAccount });
})();
