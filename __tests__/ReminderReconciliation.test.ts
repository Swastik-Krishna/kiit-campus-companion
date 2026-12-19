jest.mock('../src/services/ReminderService', () => ({
  cancelReminder: jest.fn(), getManagedReminders: jest.fn(), reminderPermission: jest.fn(),
  scheduleReminder: jest.fn(), usesApproximateTiming: jest.fn(),
}));

import { planReminders, reconcileNativeReminders } from '../src/services/ReminderReconciliation';
import * as native from '../src/services/ReminderService';
import type { CampusEvent, EventReminder, TimetableSlot } from '../src/models/CampusRecords';
import type { ManagedReminder } from '../src/models/Reminder';
import { defaultClassReminderSettings, editionReminder, readClassReminderSettings, weeklyClassReminder } from '../src/utils/reminders';

const slot: TimetableSlot = { id: 'os', day: 0, startTime: '00:05', endTime: '01:00', subjectCode: 'OS', subjectName: 'Operating Systems', room: 'C-201', faculty: 'Prof A', type: 'theory' };
const event: CampusEvent = { id: 'fest', title: 'Fest', startAt: '2035-01-05T12:00:00Z', endAt: '2035-01-05T13:00:00Z', allDay: false, venue: 'Campus', description: '', media: [], year: 2035, seriesId: 'fest', status: 'upcoming', createdBy: 'admin' };
const record: EventReminder = { eventId: 'fest', offsetMinutes: 60, remindAt: '2035-01-04T11:00:00Z', notificationId: 'fest' };
const now = new Date(2035, 0, 1, 10);
const group = 'CSE_3_A';
const classes = { status: 'ready', cached: false, items: [slot] } as const;
const events = { status: 'ready', cached: false, items: [event] } as const;
const saved = { items: [record], known: true, removed: [] };
const settings = defaultClassReminderSettings;
const oldEvent: ManagedReminder = { ...editionReminder(event, 60), at: Date.parse(record.remindAt), approximate: false };

it('defaults to ten minutes, including crossing midnight and the week boundary', () => {
  expect(readClassReminderSettings(null)).toEqual({ enabled: true, offsetMinutes: 10 });
  expect(readClassReminderSettings({ enabled: true, offsetMinutes: -4 })).toEqual(settings);
  const reminder = weeklyClassReminder(slot, group, 10, now);
  expect(reminder.weekly).toEqual({ weekday: 7, hour: 23, minute: 55 });
  expect(reminder.at.getDay()).toBe(6);
  expect(reminder.at.getHours()).toBe(23);
  expect(reminder.at.getMinutes()).toBe(55);
  expect(weeklyClassReminder(slot, group, 0, now).weekly).toEqual({ weekday: 1, hour: 0, minute: 5 });
});

it('uses current event times and keeps the saved offset when an edition changes', () => {
  const { desired } = planReminders([oldEvent], classes, events, saved, group, settings, now);
  expect(desired.get('event:fest')?.at.toISOString()).toBe('2035-01-05T11:00:00.000Z');
  expect(desired.has('class:CSE_3_A:os')).toBe(true);
});

it('preserves unknown offline schedules but honors a queued cancellation and a group change', () => {
  const unknown = { status: 'unavailable', items: [] } as const;
  const oldClass = { ...weeklyClassReminder(slot, 'CSE_3_B', 10, now), at: now.getTime(), approximate: false };
  const result = planReminders([oldEvent, oldClass], unknown, unknown, { items: [], known: false, removed: [] }, group, settings, now);
  expect(result.preserve.has('event:fest')).toBe(true);
  expect(result.preserve.has(oldClass.key)).toBe(false);
  expect(planReminders([oldEvent], unknown, unknown, { items: [], known: false, removed: ['fest'] }, group, settings, now).preserve.size).toBe(0);
});

it('removes completed events and disabled classes', () => {
  const result = planReminders([oldEvent], classes, { ...events, items: [{ ...event, status: 'completed' }] }, saved, group, { ...settings, enabled: false }, now);
  expect(result.desired.size).toBe(0);
  expect(result.preserve.size).toBe(0);
});

it('reschedules changed events and leaves equivalent recurring classes untouched', async () => {
  jest.useFakeTimers().setSystemTime(now);
  try {
    const weekly = weeklyClassReminder(slot, group, 10, now);
    jest.mocked(native.getManagedReminders).mockResolvedValue([oldEvent, { ...weekly, at: weekly.at.getTime(), approximate: false }]);
    jest.mocked(native.reminderPermission).mockResolvedValue('granted');
    jest.mocked(native.usesApproximateTiming).mockResolvedValue(false);
    await reconcileNativeReminders('owner', classes, events, saved, group, settings, () => true);
    expect(native.cancelReminder).toHaveBeenCalledTimes(1);
    expect(native.cancelReminder).toHaveBeenCalledWith('owner', 'event:fest');
    expect(native.scheduleReminder).toHaveBeenCalledTimes(1);
    expect(native.scheduleReminder).toHaveBeenCalledWith('owner', editionReminder(event, 60), false);
  } finally { jest.useRealTimers(); }
});
