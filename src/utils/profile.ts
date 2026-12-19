import type { User } from 'firebase/auth';
import type { ProfileDraft, StudentProfile } from '../models/StudentProfile';
import { isThemePreference } from '../theme/theme';
import { getRollNumber, isKiitEmail } from './auth';
import { isSectionCode } from './recordValidation';

export type ProfileIdentity = Pick<User, 'uid' | 'email' | 'displayName' | 'photoURL'>;

export function initialProfileDraft(identity: ProfileIdentity, profile?: StudentProfile): ProfileDraft {
  return {
    name: profile?.name ?? identity.displayName ?? '',
    program: profile?.program ?? '',
    branch: profile?.branch ?? '',
    year: profile ? String(profile.year) : '',
    semester: profile ? String(profile.semester) : '',
    section: profile?.section ?? '',
    personalEmail: profile?.personalEmail ?? '',
    phone: profile?.phone ?? '',
    photoURL: profile?.photoURL ?? identity.photoURL ?? '',
  };
}

export function validateProfileDraft(draft: ProfileDraft) {
  const values = {
    name: draft.name.trim(),
    program: draft.program.trim(),
    branch: draft.branch.trim(),
    year: Number(draft.year),
    semester: Number(draft.semester),
    section: draft.section.trim(),
    personalEmail: draft.personalEmail.trim(),
    phone: draft.phone.trim(),
    photoURL: draft.photoURL,
  };
  const errors: Partial<Record<keyof ProfileDraft, string>> = {};
  for (const [key, label] of [
    ['name', 'name'], ['program', 'program'], ['branch', 'branch'], ['section', 'section'],
  ] as const) {
    if (!values[key]) errors[key] = 'Enter your ' + label + '.';
  }
  if (values.section && !isSectionCode(values.section)) errors.section = 'Enter a valid section number or code, such as 12 or A-1.';
  if (!Number.isInteger(values.year) || values.year <= 0) errors.year = 'Select your year.';
  if (!Number.isInteger(values.semester) || values.semester <= 0) errors.semester = 'Select your semester.';
  if (values.personalEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.personalEmail)) {
    errors.personalEmail = 'Enter a valid personal email address.';
  }
  if (values.phone && (!/^[+\d][\d\s() -]*$/.test(values.phone) ||
    values.phone.replace(/\D/g, '').length < 7 || values.phone.replace(/\D/g, '').length > 15)) {
    errors.phone = 'Enter a valid phone number.';
  }
  return { values, errors };
}

export function profileIdentity(identity: ProfileIdentity) {
  if (!isKiitEmail(identity.email)) throw new Error('A KIIT email is required.');
  return { collegeEmail: identity.email.toLowerCase(), rollNo: getRollNumber(identity.email) };
}

export function isStoredProfile(value: unknown): value is StudentProfile {
  if (typeof value !== 'object' || value === null) return false;
  const data = value as Record<string, unknown>;
  const strings = ['name', 'rollNo', 'collegeEmail', 'personalEmail', 'phone', 'photoURL', 'program', 'branch', 'section'];
  if (!strings.every((key) => typeof data[key] === 'string')) return false;
  if (typeof data.year !== 'number' || typeof data.semester !== 'number' ||
    !isThemePreference(data.themePref) || !['student', 'admin', 'cr'].includes(String(data.role))) return false;
  const profile = data as StudentProfile;
  const { errors } = validateProfileDraft(initialProfileDraft({ uid: '', email: profile.collegeEmail, displayName: null, photoURL: null }, profile));
  // Older custom section values must still load so the profile can be corrected.
  if (profile.section.trim()) delete errors.section;
  return !Object.keys(errors).length;
}

export function getInitials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join('') || '?';
}
