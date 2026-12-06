window.ORBIT_CONFIG = Object.freeze({
  apiBase: "https://asia-south1-first-project-6f4ed.cloudfunctions.net/api",
  contentBase: "https://asia-south1-first-project-6f4ed.cloudfunctions.net/orbitContent",
  paymentsBase: "https://asia-south1-first-project-6f4ed.cloudfunctions.net/orbitBilling",
  emailVerifyEndpoint: "https://asia-south1-first-project-6f4ed.cloudfunctions.net/orbitSendVerificationEmail",
  firebaseApiKey: "AIzaSyDVK5VLAND8B5L9KDdc_6D43S2YWw03apM",
  firebaseProjectId: "first-project-6f4ed",
  defaultCurriculum: 'CBSE',
  cloudEnabled: true,
  ENABLE_PAYMENTS: false
});
window.ENABLE_PAYMENTS = window.ORBIT_CONFIG.ENABLE_PAYMENTS;
