import type { AcademicRecord, DirectoryStudent, ProfileRequest } from '../models/AcademicProfile';
import type { StudentProfile } from '../models/StudentProfile';
import { isKiitEmail, getRollNumber } from './auth';
import { isDocumentSegment, isSectionCode, timetableGroupId } from './recordValidation';

export function academicRecord(value: AcademicRecord): AcademicRecord {
  const { name, program, branch, year, semester, section } = value;
  return { name: name.trim(), program: program.trim(), branch: branch.trim(), year, semester, section: section.trim() };
}

export function isAcademicRecord(value: unknown): value is AcademicRecord {
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  if (![data.name, data.program, data.branch, data.section].every((field) => typeof field === 'string' && field.trim())) return false;
  if (typeof data.year !== 'number' || !Number.isSafeInteger(data.year) || data.year <= 0 ||
      typeof data.semester !== 'number' || !Number.isSafeInteger(data.semester) || data.semester <= 0 ||
      !isSectionCode(String(data.section))) return false;
  try { timetableGroupId({ branch: String(data.branch), semester: data.semester, section: String(data.section) }); return true; }
  catch { return false; }
}

export function isDirectoryStudent(value: unknown): value is DirectoryStudent {
  return isAcademicRecord(value) && 'rollNo' in value && isDocumentSegment(value.rollNo) && value.rollNo === value.rollNo.toLowerCase().trim();
}

export function directoryKey(email: string): string {
  const key = getRollNumber(email).toLowerCase();
  if (!isDocumentSegment(key)) throw new Error('Invalid college roll number.');
  return key;
}

export function isProfileRequest(value: unknown): value is ProfileRequest {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  if (typeof item.collegeEmail !== 'string' || !isKiitEmail(item.collegeEmail)) return false;
  let key: string;
  try { key = directoryKey(item.collegeEmail); } catch { return false; }
  return isDocumentSegment(item.uid) &&
    isDocumentSegment(item.rollNo) && item.rollNo === key && isAcademicRecord(item.academic) &&
    typeof item.reason === 'string' && !!item.reason.trim() &&
    ['pending', 'approved', 'rejected'].includes(String(item.status)) &&
    typeof item.submittedAt === 'string' && Number.isFinite(Date.parse(item.submittedAt));
}

export function applyDirectory(profile: StudentProfile, directory: AcademicRecord | null): StudentProfile {
  return directory ? { ...profile, ...academicRecord(directory), verification: 'verified' } : { ...profile, verification: 'unverified' };
}
