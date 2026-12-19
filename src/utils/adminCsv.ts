import type { DirectoryStudent } from '../models/AcademicProfile';
import { isDirectoryStudent } from './academicProfile';
import type { CatalogSubject, PyqSubmission, TimetableGroup, TimetableSlot } from '../models/CampusRecords';
import { createPaperDetails, normalizePaperLink, parsePaperYear } from './pyqs';
import { isCatalogSubject, isDocumentSegment, isPositiveInteger, isSectionCode, isTimetableSlot, timetableGroupId } from './recordValidation';

export const maxImportRows = 500;
export type SlotImport = { group: TimetableGroup; slot: TimetableSlot };
export type CsvRow<T> = { line: number; values: string[]; record?: T; error?: string };
export type CsvPreview<T> = { rows: CsvRow<T>[]; error?: string };

export const csvTemplates = {
  timetable: {
    columns: ['branch', 'semester', 'section', 'id', 'day', 'startTime', 'endTime', 'subjectCode', 'subjectName', 'faculty', 'room', 'type'],
    example: ['CSE', '3', '12', 'mon-01', 'Monday', '09:00', '10:00', 'CS2001', 'Data Structures', 'Prof. Example', 'C-201', 'theory'],
  },
  subjects: {
    columns: ['subjectCode', 'name', 'credits', 'semester', 'branches'],
    example: ['CS2001', 'Data Structures', '4', '3', 'CSE|IT'],
  },
  students: {
    columns: ['rollNo', 'name', 'program', 'branch', 'year', 'semester', 'section'],
    example: ['1234567', 'Example Student', 'B.Tech', 'CSE', '2', '3', '12'],
  },
  pyqs: {
    columns: ['subjectCode', 'examType', 'year', 'fileUrl', 'term', 'setNumber'],
    example: ['CS2001', 'mid', '2025', 'https://example.com/paper.pdf', 'spring', '1'],
  },
} as const;

type CsvKind = keyof typeof csvTemplates;

export function csvTemplate(kind: CsvKind): string {
  const { columns, example } = csvTemplates[kind];
  return columns.join(',') + '\r\n' + example.join(',') + '\r\n';
}

// Parse RFC-style CSV including doubled quotes, quoted commas/newlines and UTF-8 BOM.
export function parseCsv(text: string): { line: number; values: string[] }[] {
  const rows: { line: number; values: string[] }[] = [];
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  let values: string[] = [];
  let field = '';
  let quoted = false;
  let closed = false;
  let line = 1;
  let startLine = 1;
  function finishField() {
    values.push(field.trim());
    field = '';
    closed = false;
  }
  function finishRow() {
    finishField();
    if (values.some(Boolean) || values.length > 1) rows.push({ line: startLine, values });
    values = [];
    startLine = line + 1;
  }

  for (let index = 0; index < normalized.length; index++) {
    const char = normalized[index];
    if (quoted) {
      if (char === '"' && normalized[index + 1] === '"') { field += '"'; index++; }
      else if (char === '"') { quoted = false; closed = true; }
      else { field += char; if (char === '\n') line++; }
    } else if (char === ',') finishField();
    else if (char === '\n') { finishRow(); line++; }
    else if (closed) {
      if (char !== ' ' && char !== '\t') throw new Error('Unexpected text after a quote on line ' + line + '.');
    } else if (char === '"') {
      if (field.trim()) throw new Error('Unexpected quote on line ' + line + '.');
      field = '';
      quoted = true;
    } else field += char;
  }
  if (quoted) throw new Error('Unclosed quoted field beginning on line ' + startLine + '.');
  if (values.length || field || closed) finishRow();
  return rows;
}

function preview<T>(text: string, kind: CsvKind, decode: (fields: Record<string, string>) => T, key: (record: T) => string): CsvPreview<T> {
  try {
    const [header, ...rows] = parseCsv(text);
    const columns = csvTemplates[kind].columns;
    const required = kind === 'pyqs' ? columns.slice(0, 4) : columns;
    if (!header || new Set(header.values).size !== header.values.length ||
        !required.every((column) => header.values.includes(column)) ||
        !header.values.every((column) => (columns as readonly string[]).includes(column))) {
      throw new Error('Expected columns: ' + required.join(', ') + (kind === 'pyqs' ? ' (term and setNumber are optional).' : '.'));
    }
    if (!rows.length) throw new Error('Add at least one data row.');
    if (rows.length > maxImportRows) throw new Error('Import up to ' + maxImportRows + ' rows at a time.');
    const seen = new Set<string>();
    return { rows: rows.map(({ line, values }) => {
      if (values.length !== header.values.length) return { line, values, error: 'Wrong number of columns.' };
      const fields = Object.fromEntries(header.values.map((name, index) => [name, values[index]]));
      const ordered = columns.map((column) => fields[column] ?? '');
      try {
        const record = decode(fields);
        const id = key(record);
        if (seen.has(id)) throw new Error('Duplicate record in this CSV.');
        seen.add(id);
        return { line, values: ordered, record };
      } catch (error) { return { line, values: ordered, error: error instanceof Error ? error.message : 'Invalid row.' }; }
    }) };
  } catch (error) { return { rows: [], error: error instanceof Error ? error.message : 'Invalid CSV.' }; }
}

function integer(value: string) {
  const parsed = /^\d+$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(parsed) ? parsed : NaN;
}

function dayNumber(value: string) {
  const names = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  if (/^[0-6]$/.test(value)) return Number(value);
  return names.findIndex((name) => name === value.toLowerCase() || name.slice(0, 3) === value.toLowerCase());
}

export function previewTimetable(text: string): CsvPreview<SlotImport> {
  return preview(text, 'timetable', (fields) => {
    const group = { branch: fields.branch, semester: integer(fields.semester), section: fields.section };
    if (!isSectionCode(group.section)) throw new Error('Enter a valid section number or code, such as 12 or A-1.');
    timetableGroupId(group);
    const candidate = {
      id: fields.id, day: dayNumber(fields.day), startTime: fields.startTime, endTime: fields.endTime,
      subjectCode: fields.subjectCode, subjectName: fields.subjectName, faculty: fields.faculty, room: fields.room, type: fields.type.toLowerCase(),
    };
    if (!isTimetableSlot(candidate) || !isDocumentSegment(candidate.subjectCode)) throw new Error('Enter a valid ID, day, HH:mm times (end after start), subject, faculty, room and theory/lab type.');
    return { group, slot: candidate };
  }, ({ group, slot }) => timetableGroupId(group) + '/' + slot.id);
}

export function previewSubjects(text: string): CsvPreview<CatalogSubject> {
  return preview(text, 'subjects', (fields) => {
    const branches = fields.branches.split('|').map((branch) => branch.trim());
    const credits = /^\d+(\.\d+)?$/.test(fields.credits) ? Number(fields.credits) : NaN;
    const subject = { subjectCode: fields.subjectCode, name: fields.name, credits, semester: integer(fields.semester), branches };
    if (!isCatalogSubject(subject) || !branches.length || new Set(branches).size !== branches.length) {
      throw new Error('Enter a valid subject code, name, non-negative credits, positive semester and unique branches separated by |.');
    }
    return subject;
  }, (subject) => subject.subjectCode);
}

export function previewPyqs(text: string, subjects: readonly CatalogSubject[], now = new Date()): CsvPreview<PyqSubmission> {
  return preview(text, 'pyqs', (fields) => {
    const subject = subjects.find((item) => item.subjectCode === fields.subjectCode);
    if (!subject || !subject.branches.length || !isPositiveInteger(subject.semester)) throw new Error('Unknown or incomplete subject code. Import subjects first.');
    const examType = fields.examType.toLowerCase();
    const year = parsePaperYear(fields.year, now);
    const fileUrl = normalizePaperLink(fields.fileUrl);
    if ((examType !== 'mid' && examType !== 'end') || year === undefined || !fileUrl) throw new Error('Enter mid or end, a valid past/current year and a public HTTPS PDF or Drive link.');
    const term = fields.term?.toLowerCase();
    const setNumber = fields.setNumber ? integer(fields.setNumber) : undefined;
    if (term && term !== 'spring' && term !== 'autumn') throw new Error('Term must be spring or autumn.');
    if (setNumber !== undefined && (!Number.isSafeInteger(setNumber) || setNumber <= 0)) throw new Error('Paper set number must be a positive integer.');
    return { ...createPaperDetails(subject, examType, year), fileUrl, ...(term === 'spring' || term === 'autumn' ? { term } : {}), ...(setNumber ? { setNumber } : {}) };
  }, (paper) => JSON.stringify([paper.subjectCode, paper.examType, paper.year, paper.fileUrl]));
}

export function validImportRecords<T>(result: CsvPreview<T>): T[] | undefined {
  if (result.error || !result.rows.length || result.rows.some((row) => row.error || row.record === undefined)) return;
  return result.rows.map((row) => row.record!);
}

// Stable identifiers make a repeated bulk import safe even after a lost response.
export async function bulkPaperId(paper: PyqSubmission): Promise<string> {
  const input = JSON.stringify([paper.subjectCode, paper.examType, paper.year, paper.fileUrl]);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return 'import-' + Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function previewStudents(text: string): CsvPreview<DirectoryStudent> {
  return preview(text, 'students', (fields) => {
    const student = {
      rollNo: fields.rollNo.toLowerCase(), name: fields.name, program: fields.program, branch: fields.branch,
      year: integer(fields.year), semester: integer(fields.semester), section: fields.section,
    };
    if (!isDirectoryStudent(student)) throw new Error('Enter a valid roll number, name, program, branch, year, semester and section.');
    return student;
  }, (student) => student.rollNo);
}
