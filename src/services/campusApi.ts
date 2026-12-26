import { Timestamp, collection as localCollection, doc as localDoc, getFirestore, type DocumentData } from 'firebase/firestore';
import { getFirebaseApp } from '../config/firebase';
import { requireCampusUser } from './firestoreAccess';

export { Timestamp, type DocumentData };
type Ref = { uid: string; parts: string[]; id: string };
type Filter = { field: string; op: string; value: unknown };
export type Query<T = DocumentData> = Ref & { filters: Filter[]; model?: T };
const now = Symbol('serverTime');
export const serverTimestamp = () => now;

export function collection(uid: string, ...parts: string[]): Query {
  return { uid, parts, filters: [], id: parts[parts.length - 1] };
}
export function doc(source: string | Query, ...parts: string[]): Ref {
  if (typeof source === 'string') return collection(source, ...parts);
  // Generate an ID locally, without sending a write.
  const id = localDoc(localCollection(getFirestore(getFirebaseApp()), 'ids')).id;
  return collection(source.uid, ...source.parts, id);
}
export const where = (field: string, op: string, value: unknown) => ({ field, op, value: encode(value) });
export const query = (source: Query, ...filters: Filter[]) => ({ ...source, filters });

function encode(value: unknown): DocumentData {
  if (value === null) return { nullValue: null };
  if (value instanceof Timestamp) return { timestampValue: value.toDate().toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === 'object') return { mapValue: { fields: encodeFields(value) } };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number' && Number.isFinite(value))
    return Number.isSafeInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  throw new Error('Invalid campus value');
}
function encodeFields(data: object) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encode(value)]));
}
function decode(value: DocumentData): unknown {
  if ('timestampValue' in value) return Timestamp.fromDate(new Date(value.timestampValue));
  if ('integerValue' in value) return Number(value.integerValue);
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(decode);
  if ('mapValue' in value) return decodeFields(value.mapValue.fields);
  return Object.values(value)[0];
}
function decodeFields(fields: Record<string, DocumentData> = {}): DocumentData {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decode(value)]));
}

async function call(uid: string, action: string, body: object = {}) {
  const base = process.env.EXPO_PUBLIC_CAMPUS_API_URL;
  if (!base) throw new Error('Missing EXPO_PUBLIC_CAMPUS_API_URL');
  const token = await requireCampusUser(uid).getIdToken();
  const response = await fetch(base.replace(/\/$/, '') + '/api/campus', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...body }),
  });
  const result = await response.json();
  const error = Array.isArray(result) ? result.find(row => row.error)?.error : result.error;
  if (!response.ok || error) throw Object.assign(new Error(error?.message ?? 'Campus API failed'), {
    code: error?.status?.toLowerCase().replace(/_/g, '-') ?? 'unavailable',
  });
  return result;
}

export async function getDocsFromServer({ uid, parts, filters }: Query) {
  const rows: DocumentData[] = await call(uid, 'list', { parts, filters });
  return { docs: rows.filter(row => row.document).map(({ document }) => ({
    id: String(document.name).split('/').pop()!, data: () => decodeFields(document.fields),
  })) };
}
export async function getDocFromServer({ uid, parts, id }: Ref, transaction?: string) {
  const [row] = await call(uid, 'get', { parts, transaction });
  if (!row?.found && !row?.missing) throw new Error('Missing document response');
  return { id, exists: () => !!row.found, data: () => row.found ? decodeFields(row.found.fields) : undefined };
}

export function writeBatch(uid: string, transaction?: string) {
  const writes: object[] = [];
  function add(kind: string, ref: Ref, data: object = {}) {
    if (uid !== ref.uid) throw new Error('Session mismatch');
    const entries = Object.entries(data);
    const timestamps = entries.filter(([, v]) => v === now).map(([k]) => k);
    const fields = encodeFields(Object.fromEntries(entries.filter(([, v]) => v !== now)));
    writes.push({ kind, parts: ref.parts, fields, timestamps });
  }
  return {
    get: (ref: Ref) => getDocFromServer(ref, transaction),
    set: (ref: Ref, data: object) => add('set', ref, data),
    update: (ref: Ref, data: object) => add('update', ref, data),
    delete: (ref: Ref) => add('delete', ref),
    async commit() { await call(uid, 'commit', { writes, transaction }); },
  };
}
export async function setDoc(ref: Ref, data: object) {
  const batch = writeBatch(ref.uid);
  batch.set(ref, data);
  await batch.commit();
}
export async function deleteDoc(ref: Ref) {
  const batch = writeBatch(ref.uid);
  batch.delete(ref);
  await batch.commit();
}
export async function updateDoc(ref: Ref, data: object) {
  const batch = writeBatch(ref.uid);
  batch.update(ref, data);
  await batch.commit();
}
export async function runTransaction<T>(uid: string, callback: (tx: ReturnType<typeof writeBatch>) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const { transaction } = await call(uid, 'beginTransaction');
    try {
      const tx = writeBatch(uid, transaction);
      const value = await callback(tx);
      await tx.commit();
      return value;
    } catch (error) {
      await call(uid, 'rollback', { transaction }).catch(() => undefined);
      if (attempt >= 3 || (error as { code?: string })?.code !== 'aborted') throw error;
      await new Promise(resolve => setTimeout(resolve, 100 * 2 ** attempt));
    }
  }
}

export type WriteBatch = ReturnType<typeof writeBatch>;
export type Transaction = WriteBatch;
