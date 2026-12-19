import type { CampusEvent, RecentItem, TimetableSlot } from '../src/models/CampusRecords';
import { currentAndNext, durationLabel, eventSummary, gradeSummary, recentPaper, slotsForDay } from '../src/utils/schedule';

const monday = new Date(2026, 11, 21, 10, 0);
const slot = (id: string, startTime: string, endTime: string, day = 1): TimetableSlot => ({
  id, startTime, endTime, day, subjectCode: 'CS101', subjectName: 'Computer Science', faculty: 'Faculty', room: 'A-101', type: 'theory',
});

it('uses the device weekday, sorts classes and handles exact class boundaries', () => {
  const first = slot('a', '09:00', '10:00');
  const second = slot('b', '10:00', '11:00');
  const third = slot('c', '14:00', '15:00');
  const slots = [third, first, slot('other', '08:00', '09:00', 2), second];
  expect(slotsForDay(slots, monday.getDay())).toEqual([first, second, third]);
  expect(currentAndNext(slots, monday)).toMatchObject({ current: second, next: third, minutesLeft: 60, minutesToNext: 240 });
  expect(currentAndNext(slots, new Date(2026, 11, 21, 8, 35))).toMatchObject({ current: undefined, next: first, minutesToNext: 25 });
  expect(currentAndNext(slots, new Date(2026, 11, 21, 15))).toMatchObject({ current: undefined, next: undefined });
  expect(currentAndNext(slots, new Date(2026, 11, 20, 10))).toMatchObject({ today: [], current: undefined, next: undefined });
  expect(durationLabel(85)).toBe('1 h 25 min');
});

it('finds events spanning today and the earliest future edition from unsorted records', () => {
  const event = (id: string, start: Date, end: Date): CampusEvent => ({
    id, seriesId: 'fest', year: 2026, title: id, startAt: start.toISOString(), endAt: end.toISOString(), venue: 'Campus', description: '', media: [], status: 'upcoming', createdBy: 'admin',
  });
  const running = event('running', new Date(2026, 11, 20, 18), new Date(2026, 11, 21, 12));
  const afternoon = event('afternoon', new Date(2026, 11, 21, 14), new Date(2026, 11, 21, 16));
  const tomorrow = event('tomorrow', new Date(2026, 11, 22, 14), new Date(2026, 11, 22, 16));
  expect(eventSummary([tomorrow, afternoon, running], monday)).toEqual({ today: running, next: afternoon });
  expect(eventSummary([], monday)).toEqual({ today: undefined, next: undefined });
});

it('selects the latest viewed paper without including events', () => {
  const first: RecentItem = { kind: 'pyq', id: 'a', title: 'Paper A', viewedAt: '2026-12-01T00:00:00Z' };
  const latest: RecentItem = { ...first, id: 'b', viewedAt: '2026-12-02T00:00:00Z' };
  expect(recentPaper([first, { ...first, kind: 'event', viewedAt: '2026-12-03T00:00:00Z' }, latest])).toEqual(latest);
  expect(recentPaper([])).toBeUndefined();
});

it('calculates a credit-weighted overall CGPA and latest semester SGPA using F = 2', () => {
  expect(gradeSummary([
    { semester: 2, courses: [{ name: 'Failed course', credits: 1, grade: 'F' }] },
    { semester: 1, courses: [{ name: 'Excellent course', credits: 5, grade: 'O' }] },
  ])).toEqual({ cgpa: 52 / 6, latestSgpa: 2 });
  expect(gradeSummary([])).toEqual({ cgpa: undefined, latestSgpa: undefined });
});
