jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {},
}));

import type { Note } from '../src/models/Note';
import { createNotesService } from '../src/services/NotesService';
import { validateNote } from '../src/utils/notes';

function makeStorage() {
  const records = new Map<string, unknown>();
  return {
    read: async (key: string) => records.get(key) ?? null,
    readPrefix: async (prefix: string) => [...records.entries()]
      .filter(([key]) => key.startsWith(prefix))
      .map(([, value]) => value),
    write: async (key: string, value: unknown) => { records.set(key, value); },
    remove: async (key: string) => { records.delete(key); },
  };
}

const draft = { title: '  Lab prep  ', subject: ' Networks ', content: '  Read chapter 2.  ' };
const trimmed = { title: 'Lab prep', subject: 'Networks', content: 'Read chapter 2.' };

it('trims values and rejects whitespace-only fields', () => {
  expect(validateNote(draft)).toEqual({ values: trimmed, errors: {} });
  expect(validateNote({ title: ' ', subject: '', content: '\n' }).errors).toEqual({
    title: 'Title is required.',
    subject: 'Subject is required.',
    content: 'Content is required.',
  });
});

it('creates, reloads, edits, and deletes a note while preserving its creation time', async () => {
  const storage = makeStorage();
  const original = await createNotesService(storage).create(draft);
  expect(original).toMatchObject(trimmed);

  const reloaded = createNotesService(storage);
  expect(await reloaded.list()).toEqual([original]);
  const edited = await reloaded.update(original.id, { ...draft, content: 'Read chapter 3.' });
  expect(edited).toEqual({ ...original, content: 'Read chapter 3.' });
  expect(await reloaded.get(original.id)).toEqual(edited);
  await reloaded.remove(original.id);
  expect(await reloaded.get(original.id)).toBeUndefined();
  expect(await reloaded.list()).toEqual([]);
});

it('keeps concurrent creates and continues processing after a failed update', async () => {
  const notes = createNotesService(makeStorage());
  const [first, second] = await Promise.all([notes.create(draft), notes.create(draft)]);
  expect(first.id).not.toBe(second.id);
  await expect(notes.update('missing', draft)).rejects.toThrow('Note not found.');
  expect(await notes.list()).toEqual(expect.arrayContaining([first, second]));
});

it('does not persist a draft that fails validation', async () => {
  const notes = createNotesService(makeStorage());
  await expect(notes.create({ ...draft, title: '' })).rejects.toThrow('Complete all note fields.');
  expect(await notes.list()).toEqual([]);
});

it('isolates local notes by account and only imports older notes on request', async () => {
  const storage = makeStorage();
  await storage.write('kiit-campus:notes:v1:prior', {
    id: 'prior', ...trimmed, createdAt: '2026-12-01T10:00:00.000Z',
  });
  const alice = createNotesService(storage, { scope: 'alice' });
  const bob = createNotesService(storage, { scope: 'bob' });

  expect(await alice.list()).toEqual([]);
  expect(await bob.list()).toEqual([]);
  expect(await alice.hasLegacyNotes()).toBe(true);

  await alice.importLegacyNotes();
  expect(await alice.list()).toEqual([{ id: 'prior', ...trimmed, createdAt: '2026-12-01T10:00:00.000Z' }]);
  expect(await bob.list()).toEqual([]);
  expect(await bob.hasLegacyNotes()).toBe(false);
});

it('persists offline changes and deletes, then replays them after restarting', async () => {
  const storage = makeStorage();
  let online = false;
  const cloud = new Map<string, Note>();

  const remote = {
    fetchNotes: async () => {
      if (!online) throw new Error('offline');
      return [...cloud.values()];
    },
    putNote: async (note: Note) => {
      if (!online) throw new Error('offline');
      cloud.set(note.id, note);
    },
    deleteNote: async (id: string) => {
      if (!online) throw new Error('offline');
      cloud.delete(id);
    },
  };

  const app = createNotesService(storage, { scope: 'student', remote });
  const note = await app.create(draft);
  await expect(app.sync()).rejects.toThrow('offline');
  expect(await app.get(note.id)).toMatchObject(trimmed);
  expect(cloud.size).toBe(0);

  online = true;
  const restarted = createNotesService(storage, { scope: 'student', remote });
  await restarted.sync();
  expect(cloud.get(note.id)).toEqual(note);

  const secondDevice = createNotesService(makeStorage(), { scope: 'student', remote });
  await secondDevice.sync();
  expect(await secondDevice.list()).toEqual([note]);

  online = false;
  await restarted.remove(note.id);
  await expect(restarted.sync()).rejects.toThrow('offline');
  expect(await restarted.list()).toEqual([]);

  online = true;
  await createNotesService(storage, { scope: 'student', remote }).sync();
  await secondDevice.sync();
  expect(cloud.size).toBe(0);
  expect(await secondDevice.list()).toEqual([]);
});

it('keeps a newer edit when an older pending write is acknowledged', async () => {
  const storage = makeStorage();
  let acknowledge: () => void = () => {};
  let markStarted: () => void = () => {};
  const started = new Promise<void>((resolve) => { markStarted = resolve; });
  const blocked = new Promise<void>((resolve) => { acknowledge = resolve; });
  const cloud = new Map<string, Note>();
  const remote = {
    fetchNotes: async () => [...cloud.values()],
    putNote: async (note: Note) => {
      markStarted();
      await blocked;
      cloud.set(note.id, note);
    },
    deleteNote: async (id: string) => { cloud.delete(id); },
  };

  const notes = createNotesService(storage, { scope: 'student', remote });
  const original = await notes.create(draft);
  const upload = notes.sync();
  await started;
  const edit = await notes.update(original.id, { ...draft, content: 'Newer edit' });
  expect(await notes.get(original.id)).toEqual(edit);
  acknowledge();
  await upload;
  expect(await notes.get(original.id)).toEqual(edit);
  expect(cloud.get(original.id)).toEqual(edit);
});
