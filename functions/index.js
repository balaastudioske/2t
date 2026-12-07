const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { logger } = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();

// Firebase Functions v2 run on Cloud Run. This is deliberately limited to
// privileged account administration; public content CRUD is governed by rules.
exports.grantAdmin = onCall({ region: 'europe-west1' }, async request => {
  if (!request.auth?.token?.admin) throw new HttpsError('permission-denied', 'Administrator access is required.');
  const uid = String(request.data?.uid || '');
  if (!uid) throw new HttpsError('invalid-argument', 'A user UID is required.');
  await admin.auth().setCustomUserClaims(uid, { admin: true });
  return { ok: true, uid };
});

// A safe extension point for notifications. No personal data is sent anywhere
// until an owner configures a notification provider intentionally.
exports.onLeadCreated = onDocumentCreated({ document: 'leads/{leadId}', region: 'europe-west1' }, event => {
  logger.info('New website request received', { leadId: event.params.leadId, type: event.data?.data()?.type || 'unknown' });
});
