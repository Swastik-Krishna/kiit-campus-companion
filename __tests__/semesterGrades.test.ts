import { gradePoints } from '../src/config/grades';
import type { SavedSemester } from '../src/models/CampusRecords';
import { calculateCumulativeCGPA, calculateSGPA, nextUnusedSemester, parseSemesterNumber, summarizeGrades, validateSemesterCourses } from '../src/utils/semesterGrades';

const semester1: SavedSemester = { semester: 1, courses: [{ name: 'Mathematics', credits: 5, grade: 'O' }] };
const semester2: SavedSemester = { semester: 2, courses: [{ name: 'Physics', credits: 1, grade: 'F' }] };

it('uses KIIT F = 2 and all credit points rather than the simple average of different-credit semester averages', () => {
  expect(gradePoints.F).toBe(2);
  expect(calculateSGPA(semester1.courses)).toEqual({ status: 'ok', sgpa: 10 });
  expect(calculateSGPA(semester2.courses)).toEqual({ status: 'ok', sgpa: 2 });
  const result = calculateCumulativeCGPA([semester2, semester1]);
  expect(result).toEqual({ status: 'ok', cgpa: 52 / 6 });
  if (result.status === 'ok') {
    expect(result.cgpa).not.toBe((10 + 2) / 2);
    expect(result.cgpa.toFixed(2)).toBe('8.67');
  }
  expect(summarizeGrades([semester2, semester1])).toEqual({ cgpa: 52 / 6, latestSgpa: 2, totalCredits: 6 });
});

it('calculates an SGPA from fractional credits and counts zero-credit courses without changing the denominator', () => {
  expect(calculateSGPA([{ name: 'Lab', credits: 1.5, grade: 'E' }, { name: 'Math', credits: 3, grade: 'A' }, { name: 'Audit', credits: 0, grade: 'F' }])).toEqual({ status: 'ok', sgpa: 37.5 / 4.5 });
  expect(calculateSGPA([])).toEqual({ status: 'empty' });
  expect(calculateSGPA([{ name: 'Audit', credits: 0, grade: 'O' }])).toEqual({ status: 'zero-credits' });
  expect(calculateCumulativeCGPA([])).toEqual({ status: 'empty' });
  expect(calculateCumulativeCGPA([{ semester: 1, courses: [{ name: 'Audit', credits: 0, grade: 'O' }] }])).toEqual({ status: 'zero-credits' });
});

it('validates course names, credits, letter grades, and fully empty rows', () => {
  const valid = validateSemesterCourses([{ name: ' Lab ', credits: '1.5', grade: ' e ' }, { name: '', credits: '', grade: '' }, { name: 'Audit', credits: '0', grade: 'F' }]);
  expect(valid).toEqual({ courses: [{ name: 'Lab', credits: 1.5, grade: 'E' }, { name: 'Audit', credits: 0, grade: 'F' }], issues: [], result: { status: 'ok', sgpa: 9 } });
  const invalid = validateSemesterCourses([
    { name: '', credits: '4', grade: 'A' },
    { name: 'Math', credits: '-2', grade: 'A' },
    { name: 'Physics', credits: 'not a number', grade: '12' },
    { name: 'Lab', credits: '', grade: '' },
    { name: 'Networks', credits: 'Infinity', grade: 'E' },
  ]);
  expect(invalid.issues.map((issue) => Object.keys(issue))).toEqual([['index','name'],['index','credits'],['index','credits','grade'],['index','credits','grade'],['index','credits']]);
  expect(invalid.result).toBeUndefined();
  expect(validateSemesterCourses([{ name: '', credits: '', grade: '' }]).result).toEqual({ status: 'empty' });
  expect(validateSemesterCourses([{ name: 'Math', credits: '0', grade: 'O' }]).result).toEqual({ status: 'zero-credits' });
});

it('requires a positive whole semester number and chooses the first unused semester', () => {
  expect(parseSemesterNumber(' 3 ')).toBe(3);
  for (const value of ['', '0', '-2', '1.5', 'abc', '999999999999999999999999']) expect(parseSemesterNumber(value)).toBeUndefined();
  expect(nextUnusedSemester([semester1, { ...semester2, semester: 3 }])).toBe(2);
  expect(nextUnusedSemester([])).toBe(1);
});
