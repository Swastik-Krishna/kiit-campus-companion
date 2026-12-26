jest.mock('firebase/auth', () => ({ getIdTokenResult: jest.fn(async () => ({ claims: {} })) }));
jest.mock('../src/services/campusApi', () => ({
  doc: jest.fn((_db, ...parts: string[]) => parts.join('/')), runTransaction: jest.fn(),
}));
jest.mock('../src/services/firestoreAccess', () => ({
  getCampusFirestore: jest.fn(() => 'db'), requireCampusUser: jest.fn(() => ({ uid: 'student', email: '1234@kiit.ac.in', displayName: 'Google Student', photoURL: null })),
}));
import { runTransaction, type Transaction } from '../src/services/campusApi';
import { createFirestoreProfileService } from '../src/services/FirestoreProfileService';
import type { StudentProfile } from '../src/models/StudentProfile';

const directory = { name: 'Directory Student', program: 'B.Tech', branch: 'CSSE', year: 2, semester: 3, section: '3' };
const local: StudentProfile = { ...directory, name: 'Manual Student', section: '12', rollNo: '1234', collegeEmail: '1234@kiit.ac.in', phone: '9876543210', personalEmail: '', role: 'student', themePref: 'dark', photoURL: '' };
function transaction(profile: StudentProfile | null, roster: typeof directory | null) {
  const set = jest.fn();
  const get = jest.fn(async (ref: unknown) => {
    const data = ref === 'users/student' ? profile : roster;
    return { exists: () => data !== null, data: () => data };
  });
  jest.mocked(runTransaction).mockImplementation(async (_db, fn) => fn({ get, set } as unknown as Transaction));
  return set;
}

it('auto-provisions the first profile using its own directory record', async () => {
  const set = transaction(null, directory);
  const value = await createFirestoreProfileService('student').fetch();
  expect(value).toMatchObject({ ...directory, rollNo: '1234', verification: 'verified' });
  expect(set).toHaveBeenCalledWith('users/student', expect.objectContaining({ ...directory, collegeEmail: '1234@kiit.ac.in' }));
  expect(set.mock.calls[0][1]).not.toHaveProperty('verification');
});

it('returns null for manual onboarding when the roll number is absent', async () => {
  const set = transaction(null, null);
  expect(await createFirestoreProfileService('student').fetch()).toBeNull();
  expect(set).not.toHaveBeenCalled();
});

it('applies updated directory academic fields while preserving personal details and roll correction', async () => {
  const set = transaction({ ...local, rollNo: 'corrected' }, directory);
  const value = await createFirestoreProfileService('student').put(local);
  expect(value).toMatchObject({ ...directory, rollNo: 'corrected', phone: local.phone, themePref: 'dark', verification: 'verified' });
  expect(set).toHaveBeenCalledTimes(1);
});
