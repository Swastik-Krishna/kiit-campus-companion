export const programs = ['B.Tech', 'M.Tech', 'BCA', 'MCA', 'BBA', 'MBA', 'B.Sc', 'M.Sc', 'B.Com', 'B.A.', 'Other'] as const;
export const branches = ['CSE', 'IT', 'CSSE', 'CSCE', 'ECE', 'EEE', 'EE', 'ME', 'CE', 'Biotechnology', 'Management', 'Other'] as const;
export const years = ['1', '2', '3', '4', '5', '6'] as const;
export const semesters = Array.from({ length: 12 }, (_, index) => String(index + 1));

const departmentLabels: Readonly<Record<string, string>> = {
  CSE: 'Computer Science and Engineering',
  IT: 'Information Technology',
  CSSE: 'Computer Science and Systems Engineering',
  CSCE: 'Computer Science and Communication Engineering',
  ECE: 'Electronics and Communication Engineering',
  EEE: 'Electrical and Electronics Engineering',
  EE: 'Electrical Engineering',
  ME: 'Mechanical Engineering',
  CE: 'Civil Engineering',
};

export function departmentName(branch: string): string {
  return departmentLabels[branch] ?? branch;
}
