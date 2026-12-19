import type { DocumentPickerAsset } from 'expo-document-picker';
import type { Pyq, PyqSubmission } from '../models/CampusRecords';
import { isPaperDetails, normalizePaperLink, type PaperDetails } from '../utils/pyqs';
import type { MediaProvider } from './media';
import type { PdfDraftStore } from './PdfDraftStore';
import type { StorageService } from './StorageService';

type Source = { kind: 'link'; url: string } | { kind: 'file'; name: string; size: number; uploadedUrl?: string };
export type QueuedPaper = { id: string; details: PaperDetails; source: Source; status: 'queued' | 'submitted'; createdAt: string; failed?: boolean };
type SubmitSource = { kind: 'link'; url: string } | { kind: 'file'; asset: DocumentPickerAsset };
type Remote = { submitPyq(input: PyqSubmission, submissionId: string): Promise<string> };

function isQueuedPaper(value: unknown): value is QueuedPaper {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<QueuedPaper>;
  if (typeof record.id !== 'string' || !isPaperDetails(record.details) || typeof record.createdAt !== 'string' || !record.source || (record.status !== 'queued' && record.status !== 'submitted')) return false;
  const source = record.source;
  return source.kind === 'link' ? typeof source.url === 'string' && !!normalizePaperLink(source.url) : source.kind === 'file' && typeof source.name === 'string' && typeof source.size === 'number';
}

export function createPyqSubmissionService(storage: typeof StorageService, scope: string, remote: Remote, media: MediaProvider, files: PdfDraftStore) {
  const prefix = scope + ':pyq-submission:';
  const listeners = new Set<() => void>();
  let pending: Promise<unknown> = Promise.resolve();
  let inFlight: Promise<void> | undefined;
  let version = 0;

  function mutate<T>(operation: () => Promise<T>) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }
  function notify() { for (const listener of listeners) listener(); }
  async function list() { await pending; return (await storage.readPrefix(prefix)).filter(isQueuedPaper).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  async function write(value: QueuedPaper) { await storage.write(prefix + value.id, value); notify(); }

  async function send(record: QueuedPaper) {
    let current = record;
    try {
      let url: string;
      if (current.source.kind === 'link') url = current.source.url;
      else if (current.source.uploadedUrl) url = current.source.uploadedUrl;
      else {
        url = await media.uploadPdf(await files.read(scope, current.id), current.id);
        current = { ...current, source: { ...current.source, uploadedUrl: url } };
        await mutate(() => write(current));
      }
      await remote.submitPyq({ ...current.details, fileUrl: url }, current.id);
      await mutate(() => write({ ...current, status: 'submitted', failed: false }));
      if (current.source.kind === 'file') await files.remove(scope, current.id).catch(() => {});
    } catch {
      if (!current.failed) await mutate(() => write({ ...current, failed: true }));
    }
  }

  function sync() {
    if (!inFlight) inFlight = (async () => {
      let started: number;
      do {
        started = version;
        for (const record of (await list()).filter((value) => value.status === 'queued')) await send(record);
      } while (started !== version);
    })().finally(() => { inFlight = undefined; });
    return inFlight;
  }

  return {
    configured: media.configured, sync, list,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    submit(details: PaperDetails, input: SubmitSource) {
      return mutate(async () => {
        if (!isPaperDetails(details)) throw new Error('Choose a subject, exam and valid year.');
        const id = `pyq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
        let source: Source;
        if (input.kind === 'link') {
          const url = normalizePaperLink(input.url);
          if (!url) throw new Error('Enter a valid HTTPS PDF or Drive link.');
          source = { kind: 'link', url };
        } else {
          if (!media.configured) throw new Error('File uploads need Cloudinary configuration.');
          source = { kind: 'file', ...await files.stage(scope, id, input.asset) };
        }
        version++;
        try { await write({ id, details, source, status: 'queued', createdAt: new Date().toISOString() }); }
        catch (error) { if (source.kind === 'file') await files.remove(scope, id).catch(() => {}); throw error; }
        return id;
      });
    },
    reconcile(confirmed: readonly Pyq[]) {
      return mutate(async () => {
        const ids = new Set(confirmed.map((paper) => paper.id));
        const submitted = (await storage.readPrefix(prefix)).filter(isQueuedPaper).filter((record) => record.status === 'submitted' && ids.has(record.id));
        for (const record of submitted) {
          if (record.source.kind === 'file') await files.remove(scope, record.id).catch(() => {});
          await storage.remove(prefix + record.id);
        }
        if (submitted.length) notify();
      });
    },
  };
}
