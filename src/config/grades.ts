// KIIT examination regulations: https://coe.kiit.ac.in/examination-regulations
// Edit this map if the grading scale changes.
export const gradePoints = {
  O: 10,
  E: 9,
  A: 8,
  B: 7,
  C: 6,
  D: 5,
  F: 2,
} as const satisfies Readonly<Record<string, number>>;

export type Grade = keyof typeof gradePoints;

export function isGrade(value: unknown): value is Grade {
  return typeof value === 'string' && Object.hasOwn(gradePoints, value);
}
