jest.mock('firebase/auth', () => ({ getIdTokenResult: jest.fn() }));
jest.mock('../src/services/campusApi', () => ({
  collection: jest.fn(), doc: jest.fn((_db, ...parts: string[]) => parts.join('/')),
  getDocsFromServer: jest.fn(), writeBatch: jest.fn(), runTransaction: jest.fn(),
}));
jest.mock('../src/services/firestoreAccess', () => ({
  getCampusFirestore: jest.fn(() => 'db'), requireCampusUser: jest.fn(() => ({ uid: 'admin' })),
}));
jest.mock('../src/services/FirestoreCampusRecords', () => ({ createCampusRecordsRepository: jest.fn(() => ({})) }));

import { getIdTokenResult, type IdTokenResult } from 'firebase/auth';
import { runTransaction, writeBatch, type Transaction, type WriteBatch } from '../src/services/campusApi';
import { createAdminService } from '../src/services/AdminService';
import type { CatalogSubject, Pyq } from '../src/models/CampusRecords';
import { csvTemplate, previewTimetable, validImportRecords } from '../src/utils/adminCsv';

const admin = createAdminService('admin');
const subject: CatalogSubject = { subjectCode: 'CS2001', name: 'Data Structures', credits: 4, semester: 3, branches: ['CSE', 'IT'] };

function token(role: string, signInProvider = 'google.com') {
  jest.mocked(getIdTokenResult).mockResolvedValue({ claims: { role }, signInProvider } as unknown as IdTokenResult);
}

beforeEach(() => {
  jest.clearAllMocks();
  token('admin');
});

it('blocks even a well-formed import before any Firestore write for a student or non-Google admin', async () => {
  token('student');
  await expect(admin.importSubjects([subject])).rejects.toThrow('Administrator access');
  token('admin', 'password');
  await expect(admin.importSubjects([subject])).rejects.toThrow('Administrator access');
  expect(writeBatch).not.toHaveBeenCalled();
});

it('saves validated timetable records in one batch at their group and slot IDs', async () => {
  const set = jest.fn();
  const commit = jest.fn(async () => {});
  jest.mocked(writeBatch).mockReturnValue({ set, commit } as unknown as WriteBatch);
  const records = validImportRecords(previewTimetable(csvTemplate('timetable')))!;
  await admin.importTimetable(records);
  expect(writeBatch).toHaveBeenCalledTimes(1);
  expect(set).toHaveBeenCalledWith('timetables/CSE_3_12/slots/mon-01', expect.objectContaining({ day: 1, startTime: '09:00' }));
  expect(set.mock.calls[0][1]).not.toHaveProperty('id');
  expect(commit).toHaveBeenCalledTimes(1);
  await expect(admin.importTimetable([...records, ...records])).rejects.toThrow('duplicate');
  expect(commit).toHaveBeenCalledTimes(1);
});

it('normalizes pending paper metadata using the catalog transaction and keeps the original uploader', async () => {
  const paper: Pyq = { id: 'pending', subjectCode: subject.subjectCode, subjectName: 'Old title', semester: 9, branches: ['Other'], examType: 'mid', year: 2025, fileUrl: 'https://example.com/paper.pdf', status: 'pending', uploadedBy: 'student' };
  const { id: _id, ...paperFields } = paper;
  const { subjectCode: _subjectCode, ...subjectFields } = subject;
  const get = jest.fn().mockResolvedValueOnce({ exists: () => true, data: () => paperFields }).mockResolvedValueOnce({ exists: () => true, data: () => subjectFields });
  const update = jest.fn();
  jest.mocked(runTransaction).mockImplementation(async (_db, callback) => callback({ get, update } as unknown as Transaction));
  await admin.approvePyq('pending');
  expect(get.mock.calls.map(([path]) => path)).toEqual(['pyqs/pending', 'subjects/CS2001']);
  expect(update).toHaveBeenCalledWith('pyqs/pending', {
    subjectCode: subject.subjectCode, subjectName: subject.name, semester: subject.semester, branches: subject.branches,
    examType: 'mid', year: 2025, fileUrl: paper.fileUrl, status: 'approved',
  });
  expect(update.mock.calls[0][1]).not.toHaveProperty('uploadedBy');
});
