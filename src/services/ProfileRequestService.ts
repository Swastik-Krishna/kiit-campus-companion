import { doc, getDocFromServer, runTransaction } from 'firebase/firestore';
import type { AcademicRecord, ProfileRequest } from '../models/AcademicProfile';
import { academicRecord, directoryKey, isAcademicRecord, isProfileRequest } from '../utils/academicProfile';
import { profileIdentity, type ProfileIdentity } from '../utils/profile';
import { getCampusFirestore } from './firestoreAccess';
import { StorageService } from './StorageService';

export interface ProfileRequestRemote {
  fetch(): Promise<ProfileRequest | null>;
  submit(request: ProfileRequest): Promise<void>;
}

export function createProfileRequestRemote(uid: string): ProfileRequestRemote {
  const target = () => doc(getCampusFirestore(uid), 'profileRequests', uid);
  return {
    async fetch() {
      const snapshot = await getDocFromServer(target());
      if (!snapshot.exists()) return null;
      const item = snapshot.data();
      if (!isProfileRequest(item)) throw new Error('Invalid profile request.');
      return item;
    },
    async submit(request) {
      const db = getCampusFirestore(uid);
      const ref = target();
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(ref);
        const existing = snapshot.data();
        // A lost network response must not reopen an already reviewed request.
        if (existing?.submittedAt === request.submittedAt) return;
        transaction.set(ref, request);
      });
    },
  };
}

export function createProfileRequestService(storage: typeof StorageService, key: string, identity: ProfileIdentity, remote: ProfileRequestRemote) {
  const account = profileIdentity(identity);
  let queue: Promise<unknown> = Promise.resolve();
  let inFlight: Promise<void> | undefined;
  const listeners = new Set<() => void>();
  const pendingKey = key + ':pending';
  const cacheKey = key + ':current';
  function serialized<T>(operation: () => Promise<T>): Promise<T> {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  }
  function publish() { for (const listener of listeners) listener(); }
  async function read() {
    const [pending, cached] = await Promise.all([storage.read(pendingKey), storage.read(cacheKey)]);
    return { pending: isProfileRequest(pending) ? pending : null, current: isProfileRequest(cached) ? cached : null };
  }
  function sync() {
    if (!inFlight) inFlight = serialized(async () => {
      const { pending } = await read();
      if (pending) await remote.submit(pending);
      const current = await remote.fetch();
      if (current) await storage.write(cacheKey, current);
      else await storage.remove(cacheKey);
      if (pending) await storage.remove(pendingKey);
      publish();
    }).finally(() => { inFlight = undefined; });
    return inFlight;
  }
  return {
    sync,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    load: () => serialized(read),
    async submit(academic: AcademicRecord, reason: string) {
      if (!isAcademicRecord(academic) || !reason.trim()) throw new Error('Complete the academic details and reason.');
      await serialized(async () => {
        const request: ProfileRequest = {
          uid: identity.uid, collegeEmail: account.collegeEmail, rollNo: directoryKey(account.collegeEmail),
          academic: academicRecord(academic), reason: reason.trim(), status: 'pending', submittedAt: new Date().toISOString(),
        };
        await storage.write(pendingKey, request);
        publish();
      });
      void sync().catch(() => {});
    },
  };
}
