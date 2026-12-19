import { csvTemplate, maxImportRows, parseCsv, previewPyqs, previewSubjects, previewTimetable, validImportRecords } from '../src/utils/adminCsv';
import type { CatalogSubject } from '../src/models/CampusRecords';

const subject: CatalogSubject = { subjectCode: 'CS2001', name: 'Data Structures', credits: 4, semester: 3, branches: ['CSE', 'IT'] };
const now = new Date('2026-12-19T00:00:00Z');

it('parses BOM, CRLF, quoted commas, doubled quotes and multiline fields with line numbers', () => {
  expect(parseCsv('\uFEFFa,b\r\n"Hello, ""KIIT""","two\r\nlines"\r\nlast,row')).toEqual([
    { line: 1, values: ['a', 'b'] }, { line: 2, values: ['Hello, "KIIT"', 'two\nlines'] }, { line: 4, values: ['last', 'row'] },
  ]);
  expect(() => parseCsv('a,b\n"unterminated')).toThrow('Unclosed quoted field');
  expect(() => parseCsv('a,b\n"quote"x,b')).toThrow('Unexpected text');
});

it('validates the downloadable templates without inventing fields', () => {
  const slots = validImportRecords(previewTimetable(csvTemplate('timetable')));
  expect(slots).toEqual([{ group: { branch: 'CSE', semester: 3, section: '12' }, slot: {
    id: 'mon-01', day: 1, startTime: '09:00', endTime: '10:00', subjectCode: 'CS2001',
    subjectName: 'Data Structures', faculty: 'Prof. Example', room: 'C-201', type: 'theory',
  } }]);
  expect(validImportRecords(previewSubjects(csvTemplate('subjects')))).toEqual([subject]);
  expect(validImportRecords(previewPyqs(csvTemplate('pyqs'), [subject], now))).toEqual([{
    subjectCode: subject.subjectCode, subjectName: subject.name, semester: subject.semester, branches: subject.branches,
    examType: 'mid', year: 2025, fileUrl: 'https://example.com/paper.pdf', term: 'spring', setNumber: 1,
  }]);
});

it('blocks an entire timetable import containing invalid times or duplicate group/slot keys', () => {
  const [header, example] = csvTemplate('timetable').trim().split('\r\n');
  const original = example.split(',');
  const duplicate = [...original]; duplicate[0] = 'cse'; duplicate[2] = '12';
  const badTime = [...original]; badTime[3] = 'bad'; badTime[6] = '08:00';
  const result = previewTimetable([header, example, duplicate.join(','), badTime.join(',')].join('\n'));
  expect(result.rows.map((row) => !!row.error)).toEqual([false, true, true]);
  expect(validImportRecords(result)).toBeUndefined();
});

it('reorders columns correctly and rejects empty or negative credits and duplicate branches', () => {
  const result = previewSubjects('name,subjectCode,credits,branches,semester\n"Math, I",M101,2.5,CSE|IT,1\nBad,M102,,CSE,1\nBad,M103,-1,CSE,1\nBad,M104,2,CSE|CSE,1');
  expect(result.rows[0].record).toMatchObject({ subjectCode: 'M101', name: 'Math, I', credits: 2.5 });
  expect(result.rows.slice(1).every((row) => !!row.error)).toBe(true);
  expect(validImportRecords(result)).toBeUndefined();
});

it('requires actual known subjects, mid/end, real years and secure links in bulk PYQs', () => {
  const rows = [
    'subjectCode,examType,year,fileUrl',
    'CS2001,end,2025,https://drive.google.com/file/d/example/view',
    'missing,mid,2025,https://example.com/file.pdf',
    'CS2001,final,2025,https://example.com/file.pdf',
    'CS2001,mid,2027,https://example.com/file.pdf',
    'CS2001,mid,2025,http://example.com/file.pdf',
    'CS2001,mid,2025,https://user:pass@example.com/file.pdf',
    'CS2001,end,2025,https://drive.google.com/file/d/example/view',
  ];
  const result = previewPyqs(rows.join('\n'), [subject], now);
  expect(result.rows[0].record?.subjectName).toBe(subject.name);
  expect(result.rows.slice(1).every((row) => !!row.error)).toBe(true);
});

it('rejects missing or duplicate headers, malformed CSV, empty input and oversized batches', () => {
  expect(previewSubjects('').error).toBeDefined();
  expect(previewSubjects('subjectCode,name,credits,semester,semester\nX,Y,3,1,CSE').error).toBeDefined();
  expect(previewSubjects('subjectCode,name,credits,semester,branches\n').error).toBeDefined();
  expect(previewSubjects('subjectCode,name,credits,semester,branches\nX,"bad,3,1,CSE').error).toBeDefined();
  const large = 'subjectCode,name,credits,semester,branches\n' + Array.from({ length: maxImportRows + 1 }, (_, i) => 'C' + i + ',Example,1,1,CSE').join('\n');
  expect(previewSubjects(large).error).toContain('500');
});

it('matches numeric section codes from the student profile to imported timetable groups', () => {
  const result = previewTimetable(csvTemplate('timetable').replace('CSE,3,12,', 'CSSE,3,3,'));
  expect(validImportRecords(result)?.[0].group).toEqual({ branch: 'CSSE', semester: 3, section: '3' });
  expect(previewTimetable(csvTemplate('timetable').replace('CSE,3,12,', 'CSE,3,-1,')).rows[0].error).toBeDefined();
});
