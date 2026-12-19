import type { CampusEvent, EventSeries } from '../src/models/CampusRecords';
import { cloneEdition, completedHistory, editionStatus, eventMediaSource, groupCampusEvents, legacyEdition, parseCampusDateTime, previousEditions } from '../src/utils/eventEditions';
import { editionReminder, reminderIdentifier } from '../src/utils/reminders';

const now = new Date(2026, 11, 18, 10);
const event = (id: string, start: Date, end: Date, seriesId = 'fest'): CampusEvent => ({
  id, seriesId, year: start.getFullYear(), startAt: start.toISOString(), endAt: end.toISOString(), title: id,
  venue: 'Campus', description: 'Details', media: [], status: 'upcoming', createdBy: 'admin',
});

it('sorts active events for today, future events, and completed editions including completed events earlier today', () => {
  const ongoing = event('ongoing', new Date(2026, 11, 17, 18), new Date(2026, 11, 18, 12));
  const today = event('today', new Date(2026, 11, 18, 15), new Date(2026, 11, 18, 16));
  const tomorrow = event('tomorrow', new Date(2026, 11, 19, 15), new Date(2026, 11, 19, 16));
  const ended = event('ended', new Date(2026, 11, 18, 9), now);
  const old = event('old', new Date(2025, 11, 18, 9), new Date(2025, 11, 18, 10));
  expect(groupCampusEvents([tomorrow, old, today, ended, ongoing], now)).toEqual({ today: [ongoing, today], upcoming: [tomorrow], completed: [ended, old] });
  expect(editionStatus(ongoing, now)).toBe('ongoing');
  expect(editionStatus({ ...tomorrow, status: 'completed' }, now)).toBe('completed');
});

it('groups history by series and year and selects only prior years of the current series', () => {
  const current = event('current', new Date(2026, 11, 18, 12), new Date(2026, 11, 18, 13));
  const old = event('old', new Date(2024, 11, 18, 9), new Date(2024, 11, 18, 10));
  const previous = event('previous', new Date(2025, 11, 18, 9), new Date(2025, 11, 18, 10));
  const other = event('other', new Date(2025, 11, 18, 9), new Date(2025, 11, 18, 10), 'quiz');
  const series: EventSeries[] = [{ id: 'fest', name: 'Fest', about: '', coverImage: '' }, { id: 'quiz', name: 'Quiz', about: '', coverImage: '' }];
  expect(previousEditions([old, other, current, previous], current)).toEqual([previous, old]);
  expect(completedHistory([old, other, current, previous], series, now)).toEqual([
    { id: 'fest', name: 'Fest', years: [{ year: 2025, editions: [previous] }, { year: 2024, editions: [old] }] },
    { id: 'quiz', name: 'Quiz', years: [{ year: 2025, editions: [other] }] },
  ]);
});

it('validates campus dates and clones the latest edition without changing its original record', () => {
  expect(parseCampusDateTime('2027-02-30 12:00')).toBeUndefined();
  expect(parseCampusDateTime('2027-02-18 25:00')).toBeUndefined();
  const start = parseCampusDateTime('2027-02-18 10:00')!;
  const end = parseCampusDateTime('2027-02-18 12:00')!;
  expect(start).toBe('2027-02-18T04:30:00.000Z');
  const source = event('fest-26', new Date(2026, 11, 18, 9), new Date(2026, 11, 18, 10));
  const clone = cloneEdition(source, start, end, 'new-admin', now);
  expect(clone).toMatchObject({ year: 2027, seriesId: 'fest', title: source.title, startAt: start, endAt: end, createdBy: 'new-admin', status: 'upcoming' });
  expect(clone.id).not.toBe(source.id);
  expect(source.year).toBe(2026);
  expect(() => cloneEdition(source, end, start, 'new-admin', now)).toThrow();
});

it('uses each reminder offset relative to the exact event start time', () => {
  const edition = event('quiz', new Date('2026-12-19T10:00:00Z'), new Date('2026-12-19T11:00:00Z'));
  expect(editionReminder(edition, 1440).at.toISOString()).toBe('2026-12-18T10:00:00.000Z');
  expect(editionReminder(edition, 60).at.toISOString()).toBe('2026-12-19T09:00:00.000Z');
  expect(editionReminder(edition, 15).at.toISOString()).toBe('2026-12-19T09:45:00.000Z');
  expect(reminderIdentifier('p:u', 'event:quiz')).toBe('kiit-campus:p%3Au:event%3Aquiz');
});

it('preserves date-only events and resolves public Drive image links', () => {
  const old = legacyEdition({ id: 'a', name: 'Old event', date: '2026-12-18', location: 'Campus', description: '' });
  expect(old).toMatchObject({ allDay: true, startAt: '2026-12-17T18:30:00.000Z', endAt: '2026-12-18T18:30:00.000Z' });
  const url = 'https://drive.google.com/file/d/sample-id/view';
  expect(eventMediaSource({ url, type: 'image' })).toBe('https://drive.google.com/uc?export=view&id=sample-id');
  expect(eventMediaSource({ url, type: 'pdf' })).toBe(url);
});
