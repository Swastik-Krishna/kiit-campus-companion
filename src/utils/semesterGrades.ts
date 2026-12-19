import { isGrade } from '../config/grades';
import type { SavedSemester, SemesterCourse } from '../models/CampusRecords';
import { calculateCGPA, parseCourseNumber, type CGPAResult } from './calculateCGPA';

export type CourseDraft = { name: string; credits: string; grade: string };
export type CourseDraftIssue = { index: number; name?: string; credits?: string; grade?: string };
export type SGPAResult = Exclude<CGPAResult, { status: 'ok' }> | { status: 'ok'; sgpa: number };

function gradeInputs(courses: readonly SemesterCourse[]) {
  return courses.map(({ grade, credits }) => ({ gradePoint: grade, credit: credits }));
}

export function calculateSGPA(courses: readonly SemesterCourse[]): SGPAResult {
  const result = calculateCGPA(gradeInputs(courses));
  return result.status === 'ok' ? { status: 'ok', sgpa: result.cgpa } : result;
}

// Each course contributes its own credits and grade points to the cumulative total.
export function calculateCumulativeCGPA(semesters: readonly SavedSemester[]): CGPAResult {
  return calculateCGPA(semesters.flatMap(({ courses }) => gradeInputs(courses)));
}

export function summarizeGrades(semesters: readonly SavedSemester[]) {
  const ordered = [...semesters].sort((a, b) => b.semester - a.semester);
  const result = calculateCumulativeCGPA(ordered);
  const latest = ordered[0] ? calculateSGPA(ordered[0].courses) : undefined;
  return {
    cgpa: result.status === 'ok' ? result.cgpa : undefined,
    latestSgpa: latest?.status === 'ok' ? latest.sgpa : undefined,
    totalCredits: totalCredits(ordered.flatMap((semester) => semester.courses)),
  };
}

export function totalCredits(courses: readonly SemesterCourse[]) {
  return courses.reduce((sum, course) => sum + course.credits, 0);
}

export function parseSemesterNumber(value: string): number | undefined {
  const text = value.trim();
  if (!/^[1-9]\d*$/.test(text)) return;
  const semester = Number(text);
  return Number.isSafeInteger(semester) ? semester : undefined;
}

export function nextUnusedSemester(semesters: readonly SavedSemester[]): number {
  const used = new Set(semesters.map(({ semester }) => semester));
  let next = 1;
  while (used.has(next)) next++;
  return next;
}

export function validateSemesterCourses(rows: readonly CourseDraft[]) {
  const courses: SemesterCourse[] = [];
  const issues: CourseDraftIssue[] = [];
  rows.forEach((row, index) => {
    const name = row.name.trim();
    const grade = row.grade.trim().toUpperCase();
    if (!name && !grade && !row.credits.trim()) return;
    const credits = parseCourseNumber(row.credits);
    const issue: CourseDraftIssue = { index };
    if (!name) issue.name = 'Enter the course name.';
    if (!Number.isFinite(credits) || credits < 0) issue.credits = 'Enter non-negative numeric credits.';
    if (!isGrade(grade)) issue.grade = 'Choose a valid KIIT letter grade.';
    if (issue.name || issue.credits || issue.grade) issues.push(issue);
    else if (isGrade(grade)) courses.push({ name, credits, grade });
  });
  return { courses, issues, result: issues.length ? undefined : calculateSGPA(courses) };
}
