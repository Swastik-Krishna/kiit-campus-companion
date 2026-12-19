import type { CampusEvent, EventReminder, TimetableSlot } from '../models/CampusRecords';
import type { Event } from '../models/Event';
import type { ManagedReminder, Reminder, WeeklyReminder } from '../models/Reminder';
import { daysOfWeek, type Subject } from '../models/Subject';
import { getCampusDate } from './events';

export const eventReminderTime = '9:00 a.m. IST';
export const webReminderNotice = 'Local reminders are available on iOS and Android.';

const reminderDisplay = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

function campusTime(day: string, time: string) {
  return new Date(day + 'T' + time + ':00+05:30');
}

export function classReminder(subject: Subject, now: Date): Reminder {
  const date = new Date(getCampusDate(now) + 'T00:00:00Z');
  const daysUntilClass = (daysOfWeek.indexOf(subject.day) + 1 - date.getUTCDay() + 7) % 7;
  date.setUTCDate(date.getUTCDate() + daysUntilClass);
  let at = campusTime(date.toISOString().slice(0, 10), subject.startTime);

  if (at.getTime() <= now.getTime()) {
    date.setUTCDate(date.getUTCDate() + 7);
    at = campusTime(date.toISOString().slice(0, 10), subject.startTime);
  }

  return {
    key: 'class:' + subject.id,
    title: subject.name,
    body: 'Class at ' + subject.startTime + ' IST · Room ' + subject.room,
    at,
  };
}

export function eventReminder(event: Event): Reminder {
  return {
    key: 'event:' + event.id,
    title: event.name,
    body: 'Campus event · ' + event.location,
    at: campusTime(event.date, '09:00'),
  };
}

export function formatReminder(at: number): string {
  return reminderDisplay.format(at);
}

export const eventReminderOffsets = [
  { minutes: 1440, label: '1 day before' },
  { minutes: 60, label: '1 hour before' },
  { minutes: 15, label: '15 min before' },
] as const;

export function reminderIdentifier(owner: string, key: string): string {
  return 'kiit-campus:' + encodeURIComponent(owner) + ':' + encodeURIComponent(key);
}

export function editionReminder(event: CampusEvent, offset: EventReminder['offsetMinutes']): Reminder {
  return { key: 'event:' + event.id, title: event.title, body: 'Campus event · ' + event.venue, at: new Date(Date.parse(event.startAt) - offset * 60_000) };
}

export const classReminderOffsets = [0, 5, 10, 15, 30, 60] as const;
export type ClassReminderSettings = { enabled: boolean; offsetMinutes: number };
export const defaultClassReminderSettings: ClassReminderSettings = { enabled: true, offsetMinutes: 10 };

export function readClassReminderSettings(value: unknown): ClassReminderSettings {
  if (typeof value === 'object' && value !== null && 'enabled' in value && typeof value.enabled === 'boolean' &&
    'offsetMinutes' in value && typeof value.offsetMinutes === 'number' &&
    classReminderOffsets.some((offset) => offset === value.offsetMinutes)) {
    return { enabled: value.enabled, offsetMinutes: value.offsetMinutes };
  }
  return defaultClassReminderSettings;
}

// Native weekly triggers follow the same device-local clock as Classes.
export function nextWeeklyOccurrence(weekly: WeeklyReminder, now: Date): Date {
  const at = new Date(now);
  at.setDate(at.getDate() + (weekly.weekday - 1 - at.getDay() + 7) % 7);
  at.setHours(weekly.hour, weekly.minute, 0, 0);
  if (at <= now) at.setDate(at.getDate() + 7);
  return at;
}

export function weeklyClassReminder(slot: TimetableSlot, groupId: string, offset: number, now: Date): Reminder {
  const [hour, minute] = slot.startTime.split(':').map(Number);
  const weekMinutes = 7 * 24 * 60;
  const time = (slot.day * 1440 + hour * 60 + minute - offset + weekMinutes) % weekMinutes;
  const weekly = { weekday: Math.floor(time / 1440) + 1, hour: Math.floor(time / 60) % 24, minute: time % 60 };
  return {
    key: 'class:' + groupId + ':' + slot.id,
    title: slot.subjectName,
    body: 'Class at ' + slot.startTime + ' · Room ' + slot.room,
    at: nextWeeklyOccurrence(weekly, now),
    weekly,
  };
}

export function sameReminder(existing: ManagedReminder, desired: Reminder): boolean {
  if (existing.title !== desired.title || existing.body !== desired.body) return false;
  if (desired.weekly) {
    return existing.weekly?.weekday === desired.weekly.weekday && existing.weekly.hour === desired.weekly.hour &&
      existing.weekly.minute === desired.weekly.minute;
  }
  return !existing.weekly && existing.at === desired.at.getTime();
}
