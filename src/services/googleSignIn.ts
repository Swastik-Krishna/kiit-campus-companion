import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { GoogleAuthProvider, signInWithCredential, type Auth, type User } from 'firebase/auth';
import { Platform } from 'react-native';
import { isKiitEmail } from '../utils/auth';

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();

export const googleSignInConfigured = Boolean(webClientId && (Platform.OS !== 'ios' || iosClientId));

let configured = false;

function configure() {
  if (!googleSignInConfigured) throw new Error('Google OAuth client IDs are missing.');
  if (configured) return;
  GoogleSignin.configure({
    webClientId,
    iosClientId,
    hostedDomain: 'kiit.ac.in',
  });
  configured = true;
}

export async function signInWithGoogle(auth: Auth): Promise<User | null> {
  configure();
  if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

  const result = await GoogleSignin.signIn();
  if (!isSuccessResponse(result)) return null;
  if (!isKiitEmail(result.data.user.email)) {
    await GoogleSignin.signOut().catch(() => {});
    throw { code: 'auth/kiit-account-required' };
  }
  if (!result.data.idToken) throw new Error('Google did not return an ID token.');

  const credential = GoogleAuthProvider.credential(result.data.idToken);
  const signedIn = await signInWithCredential(auth, credential);
  return signedIn.user;
}

export async function clearGoogleSession() {
  if (googleSignInConfigured) {
    configure();
    await GoogleSignin.signOut();
  }
}
