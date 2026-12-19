import type { PdfDraftStore } from './PdfDraftStore';
import { validatePdf } from '../utils/pyqs';

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('kiit-pyq-drafts', 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('files'); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction('files', mode);
      const request = operation(transaction.objectStore('files'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error ?? request.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Could not save PDF.'));
    });
  } finally { db.close(); }
}

const key = (scope: string, id: string) => `${scope}:${id}`;

export const pdfDraftStore: PdfDraftStore = {
  async stage(scope, id, asset) {
    const file = asset.file ?? await (await fetch(asset.uri)).blob();
    await validatePdf(file, asset.name);
    await transact('readwrite', (store) => store.put(file, key(scope, id)));
    return { name: asset.name, size: file.size };
  },
  async read(scope, id) {
    const file: unknown = await transact('readonly', (store) => store.get(key(scope, id)));
    if (!(file instanceof Blob)) throw new Error('The saved PDF is unavailable on this device.');
    return file;
  },
  async remove(scope, id) { await transact('readwrite', (store) => store.delete(key(scope, id))); },
};
