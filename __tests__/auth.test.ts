import { describeAuthError, getAuthRedirect, getRollNumber, isEligibleKiitUser, isKiitEmail } from '../src/utils/auth';

describe('KIIT Google authentication', () => {
  const verified = { email: '1234567@kiit.ac.in', emailVerified: true, providerData: [{ providerId: 'google.com' }] };

  it('accepts verified Google accounts on the exact KIIT domain', () => {
    expect(isEligibleKiitUser(verified)).toBe(true);
    expect(isKiitEmail('1234567@KIIT.AC.IN')).toBe(true);
    expect(getRollNumber('1234567@kiit.ac.in')).toBe('1234567');
  });

  it.each(['1234567@gmail.com', '1234567@kiit.ac.in.example.com', '1234567@sub.kiit.ac.in', 'kiit.ac.in', '@kiit.ac.in', null])(
    'rejects non-college or malformed email %s',
    (email) => expect(isEligibleKiitUser({ ...verified, email })).toBe(false),
  );

  it('rejects unverified college accounts and password-only accounts', () => {
    expect(isEligibleKiitUser({ ...verified, emailVerified: false })).toBe(false);
    expect(isEligibleKiitUser({ ...verified, providerData: [{ providerId: 'password' }] })).toBe(false);
  });
});

describe('authentication route guard', () => {
  it.each([
    [true, false, '/login'],
    [true, true, undefined],
    [false, false, undefined],
    [false, true, '/'],
  ] as const)('checks the route for requireUser=%s and signedIn=%s', (requireUser, signedIn, redirect) => {
    expect(getAuthRedirect(requireUser, signedIn)).toBe(redirect);
  });
});

it('reports network and college-account errors without requesting a password', () => {
  expect(describeAuthError({ code: 'auth/network-request-failed' })).toBe('Connect to the internet and try again.');
  expect(describeAuthError({ code: 'auth/kiit-account-required' })).toContain('@kiit.ac.in');
});
