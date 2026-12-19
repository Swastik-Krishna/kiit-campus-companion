import { getIdTokenResult } from 'firebase/auth';
import { doc, runTransaction } from 'firebase/firestore';
import type { StudentProfile } from '../models/StudentProfile';
import { academicRecord, applyDirectory, directoryKey, isAcademicRecord } from '../utils/academicProfile';
import { isStoredProfile, profileIdentity } from '../utils/profile';
import { getCampusFirestore, requireCampusUser } from './firestoreAccess';

export interface ProfileRemote {
  fetch(): Promise<StudentProfile | null>;
  put(profile: StudentProfile): Promise<StudentProfile>;
}

export function roleFromClaim(claim: unknown): StudentProfile['role'] {
  return claim === 'admin' || claim === 'cr' ? claim : 'student';
}

function hostedPhoto(url: string): boolean {
  return url.startsWith('https://');
}

export function createFirestoreProfileService(uid: string): ProfileRemote {
  async function reconcile(input?: StudentProfile): Promise<StudentProfile | null> {
    const user = requireCampusUser(uid);
    const account = profileIdentity(user);
    const role = roleFromClaim((await getIdTokenResult(user)).claims.role);
    const db = getCampusFirestore(uid);
    const target = doc(db, 'users', uid);
    const directory = doc(db, 'studentDirectory', directoryKey(account.collegeEmail));
    return runTransaction(db, async (transaction) => {
      const [snapshot, record] = await Promise.all([transaction.get(target), transaction.get(directory)]);
      const stored = snapshot.exists() ? snapshot.data() : null;
      const roster = record.exists() ? record.data() : null;
      if (stored && !isStoredProfile(stored)) throw new Error('The Firestore profile has an invalid format.');
      if (roster && !isAcademicRecord(roster)) throw new Error('The directory record needs administrator correction.');
      if (!input && !stored && !roster) return null;

      const base: StudentProfile = input ?? stored ?? {
        ...academicRecord(roster!), ...account, personalEmail: '', phone: '', photoURL: user.photoURL ?? '',
        themePref: 'system', role,
      };
      const updated = applyDirectory({
        ...base, ...account, rollNo: stored?.rollNo ?? account.rollNo, role,
        photoURL: hostedPhoto(base.photoURL) ? base.photoURL : stored?.photoURL ?? user.photoURL ?? '',
      }, roster);
      const { verification: _localOnly, ...fields } = updated;
      // Existing contact and theme details survive roster changes.
      if (input || !stored || Object.keys(fields).some((key) => fields[key as keyof typeof fields] !== stored[key as keyof StudentProfile])) {
        transaction.set(target, fields);
      }
      return updated;
    });
  }

  return {
    fetch: () => reconcile(),
    async put(profile) {
      const result = await reconcile(profile);
      if (!result) throw new Error('Profile is missing.');
      return result;
    },
  };
}
