import type { RecentItem } from '../src/models/CampusRecords';
import { addRecentItem, isCampusEvent, isSavedSemester, isTimetableSlot, timetableGroupId } from '../src/utils/recordValidation';

it('uses stable timetable group IDs and validates 24-hour time ranges', () => {
  expect(timetableGroupId({ branch: ' CSE (AI) ', semester: 3, section: 'a-1' })).toBe('CSE-AI_3_A-1');
  expect(() => timetableGroupId({ branch: 'CSE', semester: 0, section: 'A' })).toThrow();
  const slot = { id: 'm1', day: 1, startTime: '09:00', endTime: '10:00', subjectCode: 'CS101', subjectName: 'Algorithms', faculty: 'Faculty', room: 'C-201', type: 'theory' };
  expect(isTimetableSlot(slot)).toBe(true);
  expect(isTimetableSlot({ ...slot, day: 7 })).toBe(false);
  expect(isTimetableSlot({ ...slot, startTime: '9:00' })).toBe(false);
  expect(isTimetableSlot({ ...slot, endTime: '08:00' })).toBe(false);
});

it('caps recent records at 20 and deduplicates each kind by document ID', () => {
  const entries: RecentItem[] = Array.from({ length: 20 }, (_, index) => ({ kind: 'pyq', id: String(index), title: 'Paper', viewedAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString() }));
  const mostRecent = { ...entries[0], viewedAt: '2026-02-01T00:00:00.000Z' };
  expect(addRecentItem(entries, mostRecent)).toHaveLength(20);
  expect(addRecentItem(entries, mostRecent)[0]).toEqual(mostRecent);
  expect(addRecentItem(entries, { ...mostRecent, kind: 'event' })).toHaveLength(20);
  expect(addRecentItem(entries, { ...mostRecent, id: 'new' }).some((item) => item.id === '0')).toBe(false);
});

it('checks event time ordering, HTTPS media and numeric semester credits', () => {
  const event = { id: 'fest-26', seriesId: 'fest', year: 2026, title: 'Fest', startAt: '2026-12-18T06:00:00.000Z', endAt: '2026-12-18T10:00:00.000Z', venue: 'Campus', description: '', media: [], status: 'upcoming', createdBy: 'admin' };
  expect(isCampusEvent(event)).toBe(true);
  expect(isCampusEvent({ ...event, endAt: '2025-12-18T10:00:00.000Z' })).toBe(false);
  expect(isCampusEvent({ ...event, media: [{ type: 'pdf', url: 'file:///paper.pdf', caption: '' }] })).toBe(false);
  expect(isSavedSemester({ semester: 1, courses: [{ name: 'Math', credits: 4, grade: 'F' }] })).toBe(true);
  expect(isSavedSemester({ semester: 1, courses: [{ name: 'Math', credits: -1, grade: 'O' }] })).toBe(false);
});
