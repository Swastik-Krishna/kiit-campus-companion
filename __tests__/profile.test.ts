import { createProfileService } from '../src/services/ProfileService';
import { getInitials, initialProfileDraft, validateProfileDraft } from '../src/utils/profile';

const identity = { uid: 'first', email: '1234@kiit.ac.in', displayName: 'Sample Student', photoURL: null };
const draft = { ...initialProfileDraft(identity), program: 'B.Tech', branch: 'CSE', year: '2', semester: '3', section: 'A' };

function storage() {
  const records = new Map<string, unknown>();
  return {
    read: async (key: string) => records.get(key) ?? null,
    readPrefix: async () => [],
    write: async (key: string, value: unknown) => { records.set(key, value); },
    remove: async (key: string) => { records.delete(key); },
  };
}

it('requires academic fields and validates optional contact details', () => {
  expect(validateProfileDraft(draft).errors).toEqual({});
  expect(validateProfileDraft({ ...draft, year: '0', semester: 'bad', personalEmail: 'bad', phone: 'abcd' }).errors)
    .toEqual({
      year: 'Select your year.', semester: 'Select your semester.',
      personalEmail: 'Enter a valid personal email address.', phone: 'Enter a valid phone number.',
    });
  expect(getInitials('Sample Student')).toBe('SS');
});

it('completes onboarding once per account and retains immutable identity and preferences', async () => {
  const store = storage();
  const first = createProfileService(store, 'project', identity);
  expect(await first.load()).toBeNull();
  const created = await first.save({ ...draft, personalEmail: 'personal@example.com' }, 'dark');
  expect(created).toMatchObject({ collegeEmail: '1234@kiit.ac.in', rollNo: '1234', year: 2, semester: 3, role: 'student' });
  const restarted = createProfileService(store, 'project', identity);
  expect(await restarted.load()).toEqual(created);
  const edited = await restarted.save({ ...draft, branch: 'ECE' }, 'dark');
  expect(edited).toMatchObject({ rollNo: '1234', collegeEmail: identity.email, branch: 'ECE' });
  expect(await restarted.saveTheme('light')).toMatchObject({ themePref: 'light' });
  expect(await createProfileService(store, 'project', { ...identity, uid: 'second', email: '5678@kiit.ac.in' }).load()).toBeNull();
});

it('migrates a Step 2 profile, retries offline edits and restores the profile on a second device', async () => {
  const store = storage();
  const original = await createProfileService(store, 'project', identity).save(draft, 'system');
  await store.write('kiit-campus:profile:v1:project:first', original);
  let cloud = { ...original, rollNo: 'admin-corrected' };
  let online = false;
  const remote = {
    fetch: jest.fn(async () => { if (!online) throw new Error('offline'); return cloud; }),
    put: jest.fn(async (profile: typeof original) => {
      if (!online) throw new Error('offline');
      cloud = { ...profile, rollNo: cloud.rollNo, photoURL: '' };
      return cloud;
    }),
  };
  const migrated = createProfileService(store, 'project', identity, remote);
  expect(await migrated.load()).toEqual(original);
  await expect(migrated.sync()).rejects.toThrow('offline');
  const localPhoto = 'data:image/jpeg;base64,photo';
  await migrated.save({ ...draft, phone: '9876543210', photoURL: localPhoto }, 'dark');
  online = true;
  const restarted = createProfileService(store, 'project', identity, remote);
  expect(await restarted.load()).toMatchObject({ phone: '9876543210', themePref: 'dark' });
  expect(await restarted.sync()).toMatchObject({ rollNo: 'admin-corrected', photoURL: localPhoto });
  expect(cloud).toMatchObject({ phone: '9876543210', photoURL: '' });
  expect(await createProfileService(storage(), 'project', identity, remote).load()).toEqual(cloud);
});

it('does not discard a profile edit saved while an earlier upload is in progress', async () => {
  const store = storage();
  let finishFirst!: () => void;
  let started!: () => void;
  const firstPut = new Promise<void>((resolve) => { started = resolve; });
  const gate = new Promise<void>((resolve) => { finishFirst = resolve; });
  const remote = {
    fetch: jest.fn(async () => null),
    put: jest.fn(async (profile: Awaited<ReturnType<ReturnType<typeof createProfileService>['save']>>) => profile)
      .mockImplementationOnce(async (profile) => { started(); await gate; return profile; }),
  };
  const service = createProfileService(store, 'project', identity, remote);
  await service.save(draft, 'system');
  const sync = service.sync();
  await firstPut;
  await service.saveTheme('dark');
  finishFirst();
  expect(await sync).toMatchObject({ themePref: 'dark' });
  expect(remote.put).toHaveBeenCalledTimes(2);
});

it('accepts assigned numeric sections across branches, retains old codes, and rejects malformed entries', () => {
  for (const section of ['1', '3', '12', '50', ' 12 ', 'A', 'A-1']) {
    expect(validateProfileDraft({ ...draft, section }).errors.section).toBeUndefined();
  }
  for (const section of ['', '0', '-1', '***']) {
    expect(validateProfileDraft({ ...draft, section }).errors.section).toBeDefined();
  }
});

it('saves a changed section without changing the roll number or the rest of the profile', async () => {
  const service = createProfileService(storage(), 'project', identity);
  await service.save({ ...draft, section: '1' }, 'system');
  await service.save({ ...draft, section: '50' }, 'system');
  expect(await service.load()).toMatchObject({ branch: 'CSE', semester: 3, section: '50', rollNo: '1234' });
});
