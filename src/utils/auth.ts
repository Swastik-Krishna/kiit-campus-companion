export type CollegeIdentity = {
  email: string | null;
  emailVerified: boolean;
  providerData: readonly { providerId: string }[];
};

export function isKiitEmail(email: string | null): email is string {
  return email !== null && /^[^@\s]+@kiit\.ac\.in$/i.test(email);
}

export function isEligibleKiitUser(user: CollegeIdentity): boolean {
  return user.emailVerified && isKiitEmail(user.email) &&
    user.providerData.some(({ providerId }) => providerId === 'google.com');
}

export function getRollNumber(email: string): string {
  if (!isKiitEmail(email)) throw new Error('A KIIT email is required.');
  return email.slice(0, email.indexOf('@'));
}

export function getAuthErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string') {
    return error.code;
  }
  return undefined;
}

export function describeAuthError(error: unknown): string {
  switch (getAuthErrorCode(error)) {
    case 'auth/kiit-account-required':
      return 'Select a verified Google account ending in @kiit.ac.in.';
    case 'auth/network-request-failed':
      return 'Connect to the internet and try again.';
    case 'auth/popup-blocked':
      return 'Allow sign-in popups in your browser and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Try again later.';
    case 'auth/operation-not-allowed':
      return 'Google sign-in is disabled for this Firebase project.';
    default:
      return 'Could not sign in with Google. Try again.';
  }
}

export function getAuthRedirect(requireUser: boolean, signedIn: boolean): '/login' | '/' | undefined {
  if (requireUser && !signedIn) return '/login';
  if (!requireUser && signedIn) return '/';
}
