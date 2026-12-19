import type { Event } from '../models/Event';
import type { Note } from '../models/Note';
import { daysOfWeek, type Subject } from '../models/Subject';

function hasStrings<K extends string>(value: unknown, keys: readonly K[]): value is Record<K, string> {
  return typeof value === 'object' && value !== null &&
    keys.every((key) => typeof (value as Record<string, unknown>)[key] === 'string');
}

export function isNote(value: unknown): value is Note {
  return hasStrings(value, ['id', 'title', 'subject', 'content', 'createdAt']) &&
    Number.isFinite(Date.parse(value.createdAt));
}

export function isSubject(value: unknown): value is Subject {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  return hasStrings(value, ['id', 'name', 'faculty', 'room', 'day', 'startTime', 'endTime']) &&
    daysOfWeek.some((day) => day === value.day) && time.test(value.startTime) && time.test(value.endTime);
}

export function isEvent(value: unknown): value is Event {
  if (!hasStrings(value, ['id', 'name', 'date', 'location', 'description'])) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.date)) return false;
  const date = new Date(value.date + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value.date;
}
