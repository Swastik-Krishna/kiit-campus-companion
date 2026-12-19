jest.mock('firebase/auth', () => ({
  getIdTokenResult: jest.fn().mockResolvedValue({ signInProvider: 'google.com' }),
  signOut: jest.fn().mockResolvedValue(undefined),
  onAuthStateChanged: jest.fn(),
}));
jest.mock('../src/config/firebase', () => ({
  firebaseConfigured: true,
  firebaseProjectId: 'project',
  getFirebaseApp: jest.fn(),
}));
jest.mock('../src/services/platformAuth', () => ({
  createPlatformAuth: jest.fn(),
}));
jest.mock('../src/services/StorageService', () => ({
  StorageService: {
    read: jest.fn(),
    write: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('../src/services/googleSignIn', () => ({
  googleSignInConfigured: true,
  signInWithGoogle: jest.fn(),
  clearGoogleSession: jest.fn().mockResolvedValue(undefined),
}));

import { getIdTokenResult, onAuthStateChanged, signOut, type Auth, type User } from 'firebase/auth';
import { AuthService } from '../src/services/AuthService';
import { clearGoogleSession, signInWithGoogle } from '../src/services/googleSignIn';
import { StorageService } from '../src/services/StorageService';
import { createPlatformAuth } from '../src/services/platformAuth';

const user = {
  uid: 'student-user',
  email: '1234567@kiit.ac.in',
  emailVerified: true,
  providerData: [{ providerId: 'google.com' }],
  metadata: { lastSignInTime: 'session-1' },
} as User;
const auth = { currentUser: user } as Auth;

beforeAll(() => jest.mocked(createPlatformAuth).mockReturnValue(auth));
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(StorageService.read).mockResolvedValue(null);
  jest.mocked(getIdTokenResult).mockResolvedValue({ signInProvider: 'google.com' } as Awaited<ReturnType<typeof getIdTokenResult>>);
});

it('returns the verified college Google account', async () => {
  jest.mocked(signInWithGoogle).mockResolvedValue(user);
  await expect(AuthService.loginWithGoogle()).resolves.toBe(user);
  expect(signInWithGoogle).toHaveBeenCalledWith(auth);
});

it('signs out a rejected Google account', async () => {
  jest.mocked(signInWithGoogle).mockResolvedValue({ ...user, email: 'student@gmail.com' });
  await expect(AuthService.loginWithGoogle()).rejects.toEqual({ code: 'auth/kiit-account-required' });
  expect(signOut).toHaveBeenCalledWith(auth);
});

it('handles a cancelled sign-in', async () => {
  jest.mocked(signInWithGoogle).mockResolvedValue(null);
  await expect(AuthService.loginWithGoogle()).resolves.toBeNull();
});

it('filters out previously saved non-Google sessions', async () => {
  const stop = jest.fn();
  jest.mocked(onAuthStateChanged).mockImplementation((_auth, observer) => {
    if (typeof observer === 'function') observer({ ...user, providerData: [] });
    return stop;
  });
  const changed = jest.fn();
  const unsubscribe = AuthService.subscribe(changed, jest.fn());
  await Promise.resolve();
  expect(changed).toHaveBeenCalledWith(null);
  expect(signOut).toHaveBeenCalledWith(auth);
  unsubscribe();
  expect(stop).toHaveBeenCalled();
});

it('reads the eligible current user and logs out', async () => {
  jest.mocked(signInWithGoogle).mockResolvedValue(user);
  await AuthService.loginWithGoogle();
  expect(AuthService.currentUser()).toBe(user);
  await AuthService.logout();
  expect(signOut).toHaveBeenCalledWith(auth);
  expect(clearGoogleSession).toHaveBeenCalled();
});

it('rejects a password session even if Google is linked', async () => {
  jest.mocked(signInWithGoogle).mockResolvedValue(user);
  jest.mocked(getIdTokenResult).mockResolvedValue({ signInProvider: 'password' } as Awaited<ReturnType<typeof getIdTokenResult>>);
  await expect(AuthService.loginWithGoogle()).rejects.toEqual({ code: 'auth/kiit-account-required' });
});

it('restores a previously verified Google session offline', async () => {
  jest.mocked(StorageService.read).mockResolvedValue(user.metadata.lastSignInTime);
  jest.mocked(onAuthStateChanged).mockImplementation((_auth, observer) => {
    if (typeof observer === 'function') observer(user);
    return jest.fn();
  });
  const restored = new Promise<User | null>((resolve) => { AuthService.subscribe(resolve, jest.fn()); });
  await expect(restored).resolves.toBe(user);
  expect(getIdTokenResult).not.toHaveBeenCalled();
});
