export type AcademicRecord = {
  name: string;
  program: string;
  branch: string;
  year: number;
  semester: number;
  section: string;
};

export type DirectoryStudent = AcademicRecord & { rollNo: string };

export type ProfileRequest = {
  uid: string;
  rollNo: string;
  collegeEmail: string;
  academic: AcademicRecord;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
};
