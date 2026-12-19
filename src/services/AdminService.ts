import { collection, doc, getDocsFromServer, runTransaction, writeBatch } from 'firebase/firestore';
import { getIdTokenResult } from 'firebase/auth';
import type { DirectoryStudent, ProfileRequest } from '../models/AcademicProfile';
import { academicRecord, isDirectoryStudent, isProfileRequest } from '../utils/academicProfile';
import type { CatalogSubject, Pyq, PyqSubmission } from '../models/CampusRecords';
import { bulkPaperId, maxImportRows, type SlotImport } from '../utils/adminCsv';
import { createPaperDetails, normalizePaperLink, parsePaperYear } from '../utils/pyqs';
import { isCatalogSubject, isDocumentSegment, isPyq, isTimetableSlot, timetableGroupId } from '../utils/recordValidation';
import { createCampusRecordsRepository } from './FirestoreCampusRecords';
import { getCampusFirestore, requireCampusUser } from './firestoreAccess';

export function createAdminService(uid: string) {
  const records = createCampusRecordsRepository(uid);
  async function database() {
    const user = requireCampusUser(uid);
    const token = await getIdTokenResult(user);
    if (token.claims.role !== 'admin' || token.signInProvider !== 'google.com') throw new Error('Administrator access is required.');
    return getCampusFirestore(uid);
  }

  function validateBatch<T>(items: readonly T[], valid: (item: T) => boolean, key: (item: T) => string) {
    if (!items.length || items.length > maxImportRows || !items.every(valid) || new Set(items.map(key)).size !== items.length) {
      throw new Error('The import has invalid or duplicate records.');
    }
  }

  return {
    async fetchSeries() { await database(); return records.fetchSeries(); },
    async fetchEvents() { await database(); return records.fetchEvents(); },
    async saveSeries(series: Parameters<typeof records.saveSeries>[0]) { await database(); await records.saveSeries(series); },
    async saveEvent(event: Parameters<typeof records.saveEvent>[0]) { await database(); await records.saveEvent(event); },
    async createNextEdition(...args: Parameters<typeof records.createNextEdition>) { await database(); return records.createNextEdition(...args); },
    async fetchPendingPyqs() { await database(); return records.fetchPendingPyqs(); },
    async updateRollNumber(uid: string, rollNo: string) { await database(); await records.updateRollNumber(uid, rollNo); },
    async approvePyq(id: string) {
      if (!isDocumentSegment(id)) throw new Error('Invalid paper ID.');
      const db = await database();
      const target = doc(db, 'pyqs', id);
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(target);
        const paper = { ...snapshot.data(), id };
        if (!snapshot.exists() || !isPyq(paper)) throw new Error('Invalid pending paper.');
        if (paper.status === 'approved') return;
        const subjectDoc = await transaction.get(doc(db, 'subjects', paper.subjectCode));
        const subject = { ...subjectDoc.data(), subjectCode: paper.subjectCode };
        const url = normalizePaperLink(paper.fileUrl);
        if (!subjectDoc.exists() || !isCatalogSubject(subject) || !subject.branches.length || !url || !parsePaperYear(String(paper.year))) throw new Error('Invalid paper catalog or file.');
        transaction.update(target, { ...createPaperDetails(subject, paper.examType, paper.year), fileUrl: url, status: 'approved' });
      });
    },
    async fetchDirectory(): Promise<DirectoryStudent[]> {
      const db = await database();
      const snapshot = await getDocsFromServer(collection(db, 'studentDirectory'));
      return snapshot.docs.map((item) => ({ ...item.data(), rollNo: item.id })).filter(isDirectoryStudent);
    },
    async importStudents(items: DirectoryStudent[]) {
      validateBatch(items, isDirectoryStudent, (item) => item.rollNo);
      const db = await database();
      const batch = writeBatch(db);
      for (const item of items) batch.set(doc(db, 'studentDirectory', item.rollNo), academicRecord(item));
      await batch.commit();
    },
    async fetchProfileRequests(): Promise<ProfileRequest[]> {
      const db = await database();
      const snapshot = await getDocsFromServer(collection(db, 'profileRequests'));
      return snapshot.docs.map((item) => item.data()).filter(isProfileRequest).filter((item) => item.status === 'pending');
    },
    async reviewProfileRequest(expected: ProfileRequest, approve: boolean) {
      if (!isProfileRequest(expected)) throw new Error('Invalid profile request.');
      const db = await database();
      await runTransaction(db, async (transaction) => {
        const requestRef = doc(db, 'profileRequests', expected.uid);
        const snapshot = await transaction.get(requestRef);
        const current = snapshot.data();
        if (!isProfileRequest(current) || current.status !== 'pending' || current.submittedAt !== expected.submittedAt) {
          throw new Error('The request changed. Refresh to review it.');
        }
        if (approve) transaction.set(doc(db, 'studentDirectory', current.rollNo), academicRecord(current.academic));
        transaction.update(requestRef, { status: approve ? 'approved' : 'rejected' });
      });
    },
    async fetchCatalog(): Promise<CatalogSubject[]> {
      const db = await database();
      const snapshot = await getDocsFromServer(collection(db, 'subjects'));
      return snapshot.docs.map((item) => ({ ...item.data(), subjectCode: item.id })).filter(isCatalogSubject).sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));
    },
    async importTimetable(items: SlotImport[]) {
      validateBatch(items, ({ slot }) => isTimetableSlot(slot), ({ group, slot }) => timetableGroupId(group) + '/' + slot.id);
      const db = await database();
      const batch = writeBatch(db);
      for (const { group, slot } of items) {
        const { id, ...fields } = slot;
        batch.set(doc(db, 'timetables', timetableGroupId(group), 'slots', id), fields);
      }
      await batch.commit();
    },
    async importSubjects(items: CatalogSubject[]) {
      validateBatch(items, isCatalogSubject, (item) => item.subjectCode);
      const db = await database();
      const batch = writeBatch(db);
      for (const { subjectCode, ...fields } of items) batch.set(doc(db, 'subjects', subjectCode), fields);
      await batch.commit();
    },
    async importPyqs(items: PyqSubmission[]) {
      const papers: Pyq[] = await Promise.all(items.map(async (item) => ({
        ...item, id: await bulkPaperId(item), status: 'approved', uploadedBy: uid,
      })));
      validateBatch(papers, isPyq, (paper) => paper.id);
      const db = await database();
      const batch = writeBatch(db);
      for (const { id, ...fields } of papers) batch.set(doc(db, 'pyqs', id), fields);
      await batch.commit();
    },
  };
}

export type AdminService = ReturnType<typeof createAdminService>;
