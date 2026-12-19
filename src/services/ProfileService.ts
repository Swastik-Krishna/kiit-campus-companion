import type { ProfileDraft, StudentProfile } from '../models/StudentProfile';
import type { ThemePreference } from '../theme/theme';
import { isStoredProfile, profileIdentity, validateProfileDraft, type ProfileIdentity } from '../utils/profile';
import type { ProfileRemote } from './FirestoreProfileService';
import { academicRecord } from '../utils/academicProfile';
import type { StorageService } from './StorageService';

type LocalProfile = { value: StudentProfile; revision?: string };

function revisionId(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}

export function createProfileService(
  storage: typeof StorageService,
  projectId: string,
  identity: ProfileIdentity,
  remote?: ProfileRemote,
) {
  const key = 'kiit-campus:profile:v1:' + encodeURIComponent(projectId) + ':' + encodeURIComponent(identity.uid);
  const account = profileIdentity(identity);
  let pending: Promise<unknown> = Promise.resolve();
  let inFlight: Promise<StudentProfile | null> | undefined;
  let changes = 0;

  async function read(): Promise<LocalProfile | null> {
    const stored = await storage.read(key);
    if (stored === null) return null;

    // Profiles created in Step 2 are raw records. Upload once after the account is verified.
    if (isStoredProfile(stored) && stored.collegeEmail === account.collegeEmail) {
      return { value: stored, revision: remote ? 'legacy-profile' : undefined };
    }
    if (typeof stored === 'object' && stored !== null && 'value' in stored &&
      isStoredProfile(stored.value) && stored.value.collegeEmail === account.collegeEmail) {
      return {
        value: stored.value,
        revision: 'revision' in stored && typeof stored.revision === 'string' ? stored.revision : undefined,
      };
    }
    throw new Error('Could not read the saved profile.');
  }

  function write<T>(operation: () => Promise<T>): Promise<T> {
    const result = pending.then(operation);
    pending = result.catch(() => undefined);
    return result;
  }

  async function saveLocal(profile: StudentProfile) {
    await storage.write(key, { value: profile, revision: remote ? revisionId() : undefined });
    changes++;
    return profile;
  }

  function localPicture(local: StudentProfile | undefined, cloud: StudentProfile): StudentProfile {
    return local?.photoURL.startsWith('data:') ? { ...cloud, photoURL: local.photoURL } : cloud;
  }

  async function syncOnce(source: ProfileRemote) {
    const local = await write(read);
    const cloud = local?.revision ? await source.put(local.value) : await source.fetch();
    if (!cloud) return;

    await write(async () => {
      const current = await read();
      // Do not acknowledge or replace a local revision saved while the network was busy.
      if (current?.revision !== local?.revision) return;
      const value = localPicture(current?.value, cloud);
      await storage.write(key, { value });
    });
  }

  async function loadCached() {
    await pending;
    return (await read())?.value ?? null;
  }

  function sync(): Promise<StudentProfile | null> {
    if (!remote) return loadCached();
    if (inFlight) return inFlight;
    const source = remote;
    inFlight = (async () => {
      let started: number;
      do {
        started = changes;
        await syncOnce(source);
      } while (started !== changes);
      return loadCached();
    })().finally(() => { inFlight = undefined; });
    return inFlight;
  }

  return {
    sync,

    async load(): Promise<StudentProfile | null> {
      const cached = await loadCached();
      if (cached || !remote) return cached;
      // Other devices can restore onboarding without filling it in again.
      return sync();
    },

    save(draft: ProfileDraft, themePref: ThemePreference): Promise<StudentProfile> {
      return write(async () => {
        const { values, errors } = validateProfileDraft(draft);
        if (Object.keys(errors).length) throw new Error('Complete the required profile fields.');
        const existing = (await read())?.value;
        return saveLocal({
          ...values,
          ...(existing?.verification === 'verified' ? academicRecord(existing) : {}),
          ...account,
          rollNo: existing?.rollNo ?? account.rollNo,
          role: existing?.role ?? 'student',
          ...(existing?.verification ? { verification: existing.verification } : {}),
          themePref,
        });
      });
    },

    saveTheme(themePref: ThemePreference): Promise<StudentProfile> {
      return write(async () => {
        const existing = (await read())?.value;
        if (!existing) throw new Error('Profile is missing.');
        return saveLocal({ ...existing, themePref });
      });
    },
  };
}
