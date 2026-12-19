import { GoogleAuthProvider, signInWithPopup, type Auth, type User } from 'firebase/auth';

export const googleSignInConfigured = true;

export async function signInWithGoogle(auth: Auth): Promise<User> {
  const provider = new GoogleAuthProvider();
  // Google treats the hosted domain as a hint. Firebase claims enforce eligibility in AuthService.
  provider.setCustomParameters({ hd: 'kiit.ac.in', prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function clearGoogleSession() {}
