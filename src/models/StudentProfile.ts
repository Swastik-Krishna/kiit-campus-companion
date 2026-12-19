import type { ThemePreference } from '../theme/theme';

export type StudentProfile = {
  name: string;
  rollNo: string;
  collegeEmail: string;
  personalEmail: string;
  phone: string;
  photoURL: string;
  program: string;
  branch: string;
  year: number;
  semester: number;
  section: string;
  themePref: ThemePreference;
  role: 'student' | 'admin' | 'cr';
  verification?: 'verified' | 'unverified';
};

export type ProfileDraft = Omit<StudentProfile, 'rollNo' | 'collegeEmail' | 'role' | 'themePref' | 'verification' | 'year' | 'semester'> & {
  year: string;
  semester: string;
};
