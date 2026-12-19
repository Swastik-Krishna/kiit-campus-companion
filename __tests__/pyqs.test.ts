import type { CatalogSubject, Pyq } from '../src/models/CampusRecords';
import { createPyqCatalog } from '../src/services/PyqCatalogService';
import { createPaperDetails, groupPapers, matchesPaper, normalizePaperLink, parsePaperYear, paperEditionLabel, searchSubjects, validatePdf } from '../src/utils/pyqs';

const subject: CatalogSubject = { subjectCode: 'CS301', name: 'Operating Systems', semester: 3, credits: 4, branches: ['CSE'] };
const second: CatalogSubject = { ...subject, subjectCode: 'CS302', name: 'Database Systems' };
const paper: Pyq = { id: 'a', ...createPaperDetails(subject, 'mid', 2024), fileUrl: 'https://example.com/paper.pdf', status: 'approved', uploadedBy: 'student' };

it('searches subject code and name and groups approved papers by descending exam year', () => {
  expect(searchSubjects([subject, second], ' cs302 ')).toEqual([second]);
  expect(searchSubjects([subject, second], 'systems')).toEqual([second, subject]);
  const newest = { ...paper, id: 'b', year: 2025 };
  const duplicate = { ...paper, id: 'c' };
  expect(groupPapers([paper, newest, duplicate], '')).toEqual([{ year: 2025, papers: [newest] }, { year: 2024, papers: [paper, duplicate] }]);
  expect(groupPapers([paper, newest], '2024')).toEqual([{ year: 2024, papers: [paper] }]);
  expect(matchesPaper({ ...paper, status: 'pending' }, subject, 'CSE', 'mid')).toBe(false);
  expect(matchesPaper(paper, subject, 'ECE', 'mid')).toBe(false);
  expect(matchesPaper(paper, subject, 'CSE', 'end')).toBe(false);
});

it('validates HTTPS links and an exam year against the current year', () => {
  expect(normalizePaperLink(' https://drive.google.com/file/d/sample/view ')).toBe('https://drive.google.com/file/d/sample/view');
  expect(normalizePaperLink('javascript:alert(1)')).toBeUndefined();
  expect(normalizePaperLink('http://example.com/paper.pdf')).toBeUndefined();
  expect(normalizePaperLink('https://user:password@example.com/paper.pdf')).toBeUndefined();
  expect(parsePaperYear('2026', new Date(2026, 11))).toBe(2026);
  expect(parsePaperYear('2027', new Date(2026, 11))).toBeUndefined();
  expect(parsePaperYear('20x6')).toBeUndefined();
});

it('rejects oversized or incorrectly labelled documents and checks the PDF header', async () => {
  function fakePdf(bytes: number[], size = 100): Blob {
    return { size, type: 'application/pdf', slice: () => ({ arrayBuffer: async () => new Uint8Array(bytes).buffer }) } as unknown as Blob;
  }
  await expect(validatePdf(fakePdf([37, 80, 68, 70, 45]), 'paper.pdf')).resolves.toBeUndefined();
  await expect(validatePdf(fakePdf([1, 2, 3]), 'paper.pdf')).rejects.toThrow('readable PDF');
  await expect(validatePdf(fakePdf([37, 80, 68, 70, 45], 10_000_001), 'paper.pdf')).rejects.toThrow('10 MB');
});

it('filters catalog and paper responses and isolates cached branch and semester data', async () => {
  const records = new Map<string, unknown>();
  const storage = { read: async (key: string) => records.get(key) ?? null, write: async (key: string, value: unknown) => { records.set(key, value); }, remove: async (key: string) => { records.delete(key); }, readPrefix: async () => [] };
  const remote = { fetchSubjects: jest.fn(async () => [subject, { ...second, branches: ['ECE'] }, { ...second, semester: 4 }]), fetchApprovedPyqs: jest.fn(async () => [paper, { ...paper, id: 'pending', status: 'pending' as const }, { ...paper, id: 'wrong', branches: ['ECE'] }]) };
  const catalog = createPyqCatalog(storage, 'student', remote, 'CSE', 3);
  const subjects = jest.fn(); catalog.subjects.subscribeState(subjects);
  await catalog.subjects.refresh();
  expect(subjects).toHaveBeenLastCalledWith({ status: 'ready', items: [subject], cached: false });
  expect(remote.fetchSubjects).toHaveBeenCalledWith('CSE', 3);
  const receive = jest.fn(); const resource = catalog.papers(subject, 'mid'); resource.subscribeState(receive);
  await resource.refresh();
  expect(receive).toHaveBeenLastCalledWith({ status: 'ready', items: [paper], cached: false });
  const offline = { fetchSubjects: jest.fn(async () => { throw new Error('offline'); }), fetchApprovedPyqs: jest.fn(async () => { throw new Error('offline'); }) };
  const reopened = createPyqCatalog(storage, 'student', offline, 'CSE', 3).papers(subject, 'mid');
  const cached = jest.fn(); reopened.subscribeState(cached); await expect(reopened.refresh()).rejects.toThrow('offline');
  expect(cached).toHaveBeenLastCalledWith({ status: 'ready', items: [paper], cached: true });
  const other = createPyqCatalog(storage, 'student', offline, 'ECE', 3).subjects;
  const otherState = jest.fn(); other.subscribeState(otherState); await expect(other.refresh()).rejects.toThrow('offline');
  expect(otherState).toHaveBeenLastCalledWith({ status: 'unavailable', items: [] });
});

it('lists multiple papers within the same year with term and set labels', () => {
  const papers = [
    { id: 's2', subjectCode: 'CS1', subjectName: 'Example', branches: ['CSE'], semester: 3, examType: 'mid', year: 2023, fileUrl: 'https://example.com/2.pdf', status: 'approved', uploadedBy: 'admin', term: 'spring', setNumber: 2 },
    { id: 'a1', subjectCode: 'CS1', subjectName: 'Example', branches: ['CSE'], semester: 3, examType: 'mid', year: 2023, fileUrl: 'https://example.com/3.pdf', status: 'approved', uploadedBy: 'admin', term: 'autumn', setNumber: 1 },
    { id: 's1', subjectCode: 'CS1', subjectName: 'Example', branches: ['CSE'], semester: 3, examType: 'mid', year: 2023, fileUrl: 'https://example.com/1.pdf', status: 'approved', uploadedBy: 'admin', term: 'spring', setNumber: 1 },
  ] satisfies import('../src/models/CampusRecords').Pyq[];
  expect(groupPapers(papers, '')[0].papers.map((paper) => paper.id)).toEqual(['a1', 's1', 's2']);
  expect(groupPapers(papers, 'spring')[0].papers).toHaveLength(2);
  expect(paperEditionLabel(papers[0])).toBe('Mid Sem Spring 2023 · Paper 2');
});
