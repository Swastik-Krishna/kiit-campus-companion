import type { CatalogSubject, ExamType, Pyq } from '../models/CampusRecords';
import { matchesPaper, matchesSubject } from '../utils/pyqs';
import { isCatalogSubject, isPyq } from '../utils/recordValidation';
import { createCachedCollection } from './CachedCollection';
import type { CampusRecordsRepository } from './CampusRecordsRepository';
import type { StorageService } from './StorageService';

export function createPyqCatalog(storage: typeof StorageService, scope: string, remote: Pick<CampusRecordsRepository, 'fetchSubjects' | 'fetchApprovedPyqs'>, branch: string, semester: number) {
  const key = `${scope}:pyq:${encodeURIComponent(branch)}:${semester}`;
  const subjects = createCachedCollection(storage, key + ':subjects', [], (value): value is CatalogSubject => isCatalogSubject(value) && matchesSubject(value, branch, semester), async () => (await remote.fetchSubjects(branch, semester)).filter((subject) => matchesSubject(subject, branch, semester)));
  const resources = new Map<string, ReturnType<typeof createCachedCollection<Pyq>>>();
  function papers(subject: CatalogSubject, examType: ExamType) {
    const id = `${key}:${encodeURIComponent(subject.subjectCode)}:${examType}`;
    const existing = resources.get(id);
    if (existing) return existing;
    const valid = (value: unknown): value is Pyq => isPyq(value) && matchesPaper(value, subject, branch, examType);
    const resource = createCachedCollection(storage, id, [], valid, async () => (await remote.fetchApprovedPyqs(subject.subjectCode, examType)).filter(valid));
    resources.set(id, resource);
    return resource;
  }
  return { subjects, papers };
}
