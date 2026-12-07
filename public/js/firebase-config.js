// Copy this file to your Firebase project unchanged, then replace these values
// with the Web App configuration from Firebase Console > Project settings.
export const firebaseConfig = {
  apiKey: 'REPLACE_WITH_FIREBASE_API_KEY',
  authDomain: 'REPLACE_WITH_PROJECT.firebaseapp.com',
  projectId: 'REPLACE_WITH_PROJECT_ID',
  storageBucket: 'REPLACE_WITH_PROJECT.appspot.com',
  appId: 'REPLACE_WITH_FIREBASE_APP_ID'
};

export const firebaseEnabled = !Object.values(firebaseConfig).some(value => value.startsWith('REPLACE_WITH'));
