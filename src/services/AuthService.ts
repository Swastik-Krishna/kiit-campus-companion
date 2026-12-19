import { getIdTokenResult, onAuthStateChanged, signOut, type Auth, type User } from 'firebase/auth';
import { firebaseConfigured, firebaseProjectId, getFirebaseApp } from '../config/firebase';
import { getAuthErrorCode, isEligibleKiitUser } from '../utils/auth';
import { clearGoogleSession, googleSignInConfigured, signInWithGoogle } from './googleSignIn';
import { createPlatformAuth } from './platformAuth';
import { StorageService } from './StorageService';

let client: Auth | undefined;
let authorizedUid: string | undefined;
const isConfigured = firebaseConfigured && googleSignInConfigured;

function getClient(): Auth {
  return client ??= createPlatformAuth(getFirebaseApp());
}

function sessionKey(user: User) {
  return 'kiit-campus:google-session:v1:' + encodeURIComponent(firebaseProjectId) + ':' + encodeURIComponent(user.uid);
}

async function verifySession(user: User, allowOffline: boolean): Promise<boolean> {
  if (!isEligibleKiitUser(user)) return false;
  const signedInAt = user.metadata?.lastSignInTime;

  // Only a previously verified Google session can be restored without a fresh token.
  if (allowOffline && signedInAt) {
    const stored = await StorageService.read(sessionKey(user)).catch(() => null);
    if (stored === signedInAt) return true;
  }

  if ((await getIdTokenResult(user)).signInProvider !== 'google.com') return false;
  if (signedInAt) await StorageService.write(sessionKey(user), signedInAt).catch(() => {});
  return true;
}

export const AuthService = {
  isConfigured,

  async loginWithGoogle(): Promise<User | null> {
    let user: User | null;
    try {
      user = await signInWithGoogle(getClient());
    } catch (error) {
      if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(getAuthErrorCode(error) ?? '')) return null;
      throw error;
    }
    if (!user) return null;
    if (!(await verifySession(user, false))) {
      authorizedUid = undefined;
      await signOut(getClient());
      await clearGoogleSession().catch(() => {});
      throw { code: 'auth/kiit-account-required' };
    }
    authorizedUid = user.uid;
    return user;
  },

  async logout(): Promise<void> {
    const user = getClient().currentUser;
    if (user && process.env.EXPO_PUBLIC_EVENT_PUSH_ENABLED === 'true') {
      await import('./EventPushService').then((service) => service.removeEventPush(user.uid)).catch(() => {});
    }
    await signOut(getClient());
    authorizedUid = undefined;
    if (user) await StorageService.remove(sessionKey(user)).catch(() => {});
    await clearGoogleSession().catch(() => {});
  },

  currentUser(): User | null {
    const user = isConfigured ? getClient().currentUser : null;
    return user && authorizedUid === user.uid && isEligibleKiitUser(user) ? user : null;
  },

  subscribe(
    onUserChanged: (user: User | null) => void,
    onError: (error: unknown) => void,
  ): () => void {
    if (!isConfigured) {
      onUserChanged(null);
      return () => {};
    }
    try {
      const auth = getClient();
      let generation = 0;
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        const current = ++generation;
        if (!user) {
          authorizedUid = undefined;
          onUserChanged(null);
          return;
        }
        if (authorizedUid && authorizedUid !== user.uid) {
          authorizedUid = undefined;
          onUserChanged(null);
        }
        void verifySession(user, true).then((approved) => {
          if (generation !== current) return;
          if (approved) {
            authorizedUid = user.uid;
            onUserChanged(user);
          } else {
            authorizedUid = undefined;
            onUserChanged(null);
            void signOut(auth).catch(onError);
          }
        }).catch(() => {
          if (generation !== current) return;
          authorizedUid = undefined;
          onUserChanged(null);
        });
      });
      return () => { generation++; unsubscribe(); };
    } catch (error) {
      onError(error);
      return () => {};
    }
  },
};
