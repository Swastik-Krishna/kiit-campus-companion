import { applyDirectory, directoryKey, isAcademicRecord } from '../src/utils/academicProfile';
import { csvTemplate, previewStudents, validImportRecords } from '../src/utils/adminCsv';
import { createProfileService } from '../src/services/ProfileService';
import type { StudentProfile } from '../src/models/StudentProfile';

const identity = { uid: 'student', email: '1234@kiit.ac.in', displayName: 'Student', photoURL: null };
const academic = { name: 'Verified Student', program: 'B.Tech', branch: 'CSE', year: 2, semester: 3, section: '12' };
const profile: StudentProfile = { ...academic, name: 'Local Student', section: '50', rollNo: '1234', collegeEmail: identity.email, personalEmail: 'personal@example.com', phone: '', photoURL: '', role: 'student', themePref: 'dark' };

it('uses the verified email roll number to supply only authoritative academic fields', () => {
  expect(directoryKey('1234@KIIT.AC.IN')).toBe('1234');
  expect(applyDirectory(profile, academic)).toMatchObject({ ...academic, verification: 'verified', personalEmail: profile.personalEmail, themePref: 'dark' });
  expect(applyDirectory(profile, null)).toMatchObject({ section: '50', verification: 'unverified' });
  expect(validImportRecords(previewStudents(csvTemplate('students')))?.[0]).toMatchObject({ section: '12', branch: 'CSE' });
  expect(isAcademicRecord({ ...academic, section: '-1' })).toBe(false);
});

it('preserves verified academic details when a user edits contact information offline', async () => {
  const records = new Map<string, unknown>();
  const storage = { read: async (key: string) => records.get(key) ?? null, readPrefix: async () => [],
    write: async (key: string, value: unknown) => { records.set(key, value); }, remove: async (key: string) => { records.delete(key); } };
  const remote = { fetch: async () => applyDirectory(profile, academic), put: async (value: StudentProfile) => value };
  const service = createProfileService(storage, 'project', identity, remote);
  expect((await service.load())?.verification).toBe('verified');
  const saved = await service.save({ ...profile, year: '2', semester: '3', section: '50', personalEmail: 'new@example.com' }, 'dark');
  expect(saved).toMatchObject({ section: '12', verification: 'verified', personalEmail: 'new@example.com' });
});
