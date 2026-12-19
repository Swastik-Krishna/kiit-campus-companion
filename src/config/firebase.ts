import { getApps, initializeApp } from 'firebase/app';

const firebaseOptions = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim(),
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim(),
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
};

export const firebaseProjectId = firebaseOptions.projectId ?? '';

export const firebaseConfigured = Boolean(
  firebaseOptions.apiKey && firebaseOptions.authDomain && firebaseOptions.projectId && firebaseOptions.appId,
);

export function getFirebaseApp() {
  if (!firebaseConfigured) throw new Error('Firebase configuration is missing.');
  const existing = getApps().find((app) => app.name === 'kiit-campus-companion');
  return existing ?? initializeApp(firebaseOptions, 'kiit-campus-companion');
}
