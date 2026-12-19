import { gradePoints } from '../config/grades';

type Entry = string | number;

export type CourseInput = {
  gradePoint: Entry;
  credit: Entry;
};

type CourseIssue = {
  index: number;
  gradePointInvalid: boolean;
  creditInvalid: boolean;
};

export type CGPAResult =
  | { status: 'empty' | 'zero-credits' | 'out-of-range' }
  | { status: 'invalid'; issues: CourseIssue[] }
  | { status: 'ok'; cgpa: number };

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

function isBlank(value: Entry): boolean {
  return typeof value === 'string' && value.trim() === '';
}

export function parseCourseNumber(value: Entry): number {
  if (typeof value === 'number') return value;
  const trimmed = value.trim();
  return decimal.test(trimmed) ? Number(trimmed) : NaN;
}

function parseGrade(value: Entry, grades: Readonly<Record<string, number>>): number {
  if (typeof value === 'string') {
    const grade = value.trim().toUpperCase();
    if (Object.hasOwn(grades, grade)) return grades[grade];
  }
  return parseCourseNumber(value);
}

export function calculateCGPA(
  courses: readonly CourseInput[],
  grades: Readonly<Record<string, number>> = gradePoints,
): CGPAResult {
  let populated = false;
  let weightedPoints = 0;
  let totalCredits = 0;
  const issues: CourseIssue[] = [];

  courses.forEach(({ gradePoint, credit }, index) => {
    // Ignore entirely empty rows, but report partially filled courses.
    if (isBlank(gradePoint) && isBlank(credit)) return;
    populated = true;

    const points = parseGrade(gradePoint, grades);
    const credits = parseCourseNumber(credit);
    const gradePointInvalid = !Number.isFinite(points) || points < 0;
    const creditInvalid = !Number.isFinite(credits) || credits < 0;

    if (gradePointInvalid || creditInvalid) {
      issues.push({ index, gradePointInvalid, creditInvalid });
      return;
    }

    weightedPoints += points * credits;
    totalCredits += credits;
  });

  if (issues.length) return { status: 'invalid', issues };
  if (!populated) return { status: 'empty' };
  if (totalCredits === 0) return { status: 'zero-credits' };
  if (!Number.isFinite(weightedPoints) || !Number.isFinite(totalCredits)) {
    return { status: 'out-of-range' };
  }
  return { status: 'ok', cgpa: weightedPoints / totalCredits };
}
