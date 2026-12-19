import type { DocumentPickerAsset } from 'expo-document-picker';
import type { Pyq, PyqSubmission } from '../src/models/CampusRecords';
import { createPyqSubmissionService } from '../src/services/PyqSubmissionService';
import type { MediaProvider } from '../src/services/media';

const details = { subjectCode: 'CS301', subjectName: 'Operating Systems', semester: 3, branches: ['CSE'], examType: 'mid' as const, year: 2024 };
const link = 'https://example.com/paper.pdf';
function setup() {
  const values = new Map<string, unknown>();
  const storage = {
    read: async (key: string) => values.get(key) ?? null, readPrefix: async (prefix: string) => [...values.entries()].filter(([key]) => key.startsWith(prefix)).map(([, value]) => value),
    write: async (key: string, value: unknown) => { values.set(key, value); }, remove: async (key: string) => { values.delete(key); },
  };
  const blob = { size: 100 } as Blob;
  const files = { stage: jest.fn(async () => ({ name: 'paper.pdf', size: 100 })), read: jest.fn(async () => blob), remove: jest.fn(async () => {}) };
  const media: MediaProvider = { configured: true, uploadPdf: jest.fn(async () => link) };
  return { storage, files, media, blob };
}

it('queues a link offline, retries the same document ID, and removes the local record only after confirmation', async () => {
  const { storage, files, media } = setup();
  const offline = { submitPyq: jest.fn(async (_input: PyqSubmission, _id: string) => { throw new Error('offline'); }) };
  const first = createPyqSubmissionService(storage, 'student', offline, media, files);
  const id = await first.submit(details, { kind: 'link', url: link });
  await first.sync();
  expect(await first.list()).toMatchObject([{ id, status: 'queued', failed: true }]);
  const remote = { submitPyq: jest.fn(async (_input: PyqSubmission, paperId: string) => paperId) };
  const restarted = createPyqSubmissionService(storage, 'student', remote, media, files);
  await restarted.sync();
  expect(remote.submitPyq).toHaveBeenCalledWith({ ...details, fileUrl: link }, id);
  expect(await restarted.list()).toMatchObject([{ id, status: 'submitted' }]);
  await restarted.sync();
  expect(remote.submitPyq).toHaveBeenCalledTimes(1);
  const confirmed: Pyq = { ...details, id, fileUrl: link, status: 'pending', uploadedBy: 'student' };
  await restarted.reconcile([confirmed]);
  expect(await restarted.list()).toEqual([]);
});

it('stages a PDF and reuses its uploaded URL when the Firestore write must be retried', async () => {
  const { storage, files, media, blob } = setup();
  const remote = { submitPyq: jest.fn(async (_input: PyqSubmission, _id: string) => { throw new Error('offline'); }) };
  const service = createPyqSubmissionService(storage, 'student', remote, media, files);
  const asset = { name: 'paper.pdf', uri: 'file:///paper.pdf', size: 100 } as DocumentPickerAsset;
  const id = await service.submit(details, { kind: 'file', asset });
  expect(files.stage).toHaveBeenCalledWith('student', id, asset);
  await service.sync();
  expect(media.uploadPdf).toHaveBeenCalledWith(blob, id);
  expect(await service.list()).toMatchObject([{ id, status: 'queued', source: { kind: 'file', uploadedUrl: link } }]);
  expect(files.remove).not.toHaveBeenCalled();
  const restarted = createPyqSubmissionService(storage, 'student', { submitPyq: async (_input, id) => id }, media, files);
  await restarted.sync();
  expect(media.uploadPdf).toHaveBeenCalledTimes(1);
  expect(files.remove).toHaveBeenCalledWith('student', id);
  expect(await restarted.list()).toMatchObject([{ status: 'submitted' }]);
});
