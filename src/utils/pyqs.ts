import type { CatalogSubject, ExamType, Pyq, PyqSubmission } from '../models/CampusRecords';
import { isDocumentSegment, isPositiveInteger } from './recordValidation';

export const examLabels: Record<ExamType, string> = { mid: 'Mid Sem', end: 'End Sem' };
export const maxPdfBytes = 10_000_000;
export type PaperDetails = Omit<PyqSubmission, 'fileUrl'>;

export function matchesSubject(subject: CatalogSubject, branch: string, semester: number) {
  return subject.semester === semester && subject.branches.includes(branch);
}

export function searchSubjects(subjects: readonly CatalogSubject[], search: string) {
  const term = search.trim().toLowerCase();
  return subjects.filter((subject) => `${subject.subjectCode} ${subject.name}`.toLowerCase().includes(term)).sort((a, b) => a.name.localeCompare(b.name));
}

export function matchesPaper(paper: Pyq, subject: CatalogSubject, branch: string, examType: ExamType) {
  return paper.status === 'approved' && paper.subjectCode === subject.subjectCode && paper.semester === subject.semester && paper.branches.includes(branch) && paper.examType === examType;
}

export function groupPapers(papers: readonly Pyq[], search: string) {
  const term = search.trim().toLowerCase();
  const groups = new Map<number, Pyq[]>();
  const termRank = (paper: Pyq) => paper.term === 'autumn' ? 2 : paper.term === 'spring' ? 1 : 0;
  const sorted = [...papers].sort((a, b) => b.year - a.year || termRank(b) - termRank(a) || (a.setNumber ?? 0) - (b.setNumber ?? 0) || a.id.localeCompare(b.id));
  for (const paper of sorted) {
    if (!`${paper.year} ${paper.subjectCode} ${paper.subjectName} ${examLabels[paper.examType]} ${paper.term ?? ''} ${paper.setNumber ?? ''}`.toLowerCase().includes(term)) continue;
    const entries = groups.get(paper.year) ?? [];
    entries.push(paper);
    groups.set(paper.year, entries);
  }
  return [...groups].map(([year, entries]) => ({ year, papers: entries }));
}

export function normalizePaperLink(value: string): string | undefined {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return;
    return url.href;
  } catch { return; }
}

export function parsePaperYear(value: string, now = new Date()): number | undefined {
  const text = value.trim();
  if (!/^\d{4}$/.test(text)) return;
  const year = Number(text);
  return year >= 1900 && year <= now.getFullYear() ? year : undefined;
}

export function createPaperDetails(subject: CatalogSubject, examType: ExamType, year: number): PaperDetails {
  return { subjectCode: subject.subjectCode, subjectName: subject.name, semester: subject.semester, branches: [...subject.branches], examType, year };
}

export function isPaperDetails(value: unknown): value is PaperDetails {
  if (!value || typeof value !== 'object') return false;
  const details = value as Record<string, unknown>;
  return isDocumentSegment(details.subjectCode) && typeof details.subjectName === 'string' && !!details.subjectName.trim() &&
    isPositiveInteger(details.semester) && Array.isArray(details.branches) && details.branches.length > 0 && details.branches.every((branch) => typeof branch === 'string' && !!branch.trim()) &&
    (details.examType === 'mid' || details.examType === 'end') && isPositiveInteger(details.year) && details.year >= 1900 && details.year <= 9999;
}

export function paperEditionLabel(paper: Pick<Pyq, 'examType' | 'year' | 'term' | 'setNumber'>, fallbackNumber?: number) {
  const term = paper.term ? (paper.term === 'spring' ? 'Spring' : 'Autumn') + ' ' : '';
  const number = paper.setNumber ?? fallbackNumber;
  return `${examLabels[paper.examType]} ${term}${paper.year}${number ? ' · Paper ' + number : ''}`;
}

export function paperTitle(paper: Pick<Pyq, 'subjectName' | 'examType' | 'year' | 'term' | 'setNumber'>) {
  return `${paper.subjectName} · ${paperEditionLabel(paper)}`;
}

export async function validatePdf(file: Blob, name: string) {
  if (!/\.pdf$/i.test(name) && file.type !== 'application/pdf') throw new Error('Choose a PDF file.');
  if (!file.size || file.size > maxPdfBytes) throw new Error('Choose a PDF no larger than 10 MB.');
  const header = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const signature = [37, 80, 68, 70, 45]; // %PDF-
  if (!header.some((_, index) => signature.every((byte, offset) => header[index + offset] === byte))) throw new Error('The selected file is not a readable PDF.');
}
