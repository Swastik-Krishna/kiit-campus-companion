import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getAuthErrorCode } from '../utils/auth';

// Metro resolves the React Native auth entry, while Firebase's public types describe the web entry.
const { getReactNativePersistence } = FirebaseAuth as typeof FirebaseAuth & {
  getReactNativePersistence: (storage: typeof AsyncStorage) => FirebaseAuth.Persistence;
};

export function createPlatformAuth(app: FirebaseApp) {
  try {
    return FirebaseAuth.initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch (error) {
    // Fast Refresh can reload this module while the Firebase instance stays active.
    if (getAuthErrorCode(error) === 'auth/already-initialized') return FirebaseAuth.getAuth(app);
    throw error;
  }
}
