import { isGrade } from '../config/grades';
import type {
  CampusEvent, CatalogSubject, EventAnnouncement, EventMedia, EventReminder, EventSeries, Pyq,
  RecentItem, SavedSemester, SemesterCourse, TimetableGroup, TimetableSlot,
} from '../models/CampusRecords';

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function strings(value: Record<string, unknown>, fields: readonly string[]) {
  return fields.every((key) => typeof value[key] === 'string');
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isDocumentSegment(value: unknown): value is string {
  return nonempty(value) && !value.includes('/') && value !== '.' && value !== '..' && !/^__.*__$/.test(value);
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function credit(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function instant(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value)
    && Number.isFinite(Date.parse(value));
}

function stringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(nonempty);
}

function https(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('https://') && value.length > 8;
}

function groupPart(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9-]*$/.test(value);
}

// Section numbers and alphanumeric codes are shared by profile entry and CSV imports.
export function isSectionCode(value: string): boolean {
  const code = value.trim();
  if (!/^[A-Za-z0-9]+(?:[ _-]+[A-Za-z0-9]+)*$/.test(code)) return false;
  return !/^\d+$/.test(code) || (Number.isSafeInteger(Number(code)) && Number(code) > 0);
}

export function timetableGroupId(group: TimetableGroup): string {
  // Normalize the existing profile's branch and section values into stable collection IDs.
  const branch = group.branch.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  const section = group.section.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!groupPart(branch) || !groupPart(section) || !isPositiveInteger(group.semester)) {
    throw new Error('Invalid timetable group.');
  }
  return branch + '_' + group.semester + '_' + section;
}

export function isTimetableSlot(value: unknown): value is TimetableSlot {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  return object(value) && isDocumentSegment(value.id) &&
    typeof value.day === 'number' && Number.isInteger(value.day) && value.day >= 0 && value.day <= 6 &&
    typeof value.startTime === 'string' && time.test(value.startTime) &&
    typeof value.endTime === 'string' && time.test(value.endTime) && value.endTime > value.startTime &&
    [value.subjectCode, value.subjectName, value.faculty, value.room].every(nonempty) &&
    (value.type === 'theory' || value.type === 'lab');
}

export function isCatalogSubject(value: unknown): value is CatalogSubject {
  return object(value) && isDocumentSegment(value.subjectCode) && nonempty(value.name) &&
    credit(value.credits) && isPositiveInteger(value.semester) && stringList(value.branches);
}

export function isEventSeries(value: unknown): value is EventSeries {
  return object(value) && isDocumentSegment(value.id) && nonempty(value.name) &&
    typeof value.about === 'string' && (value.coverImage === '' || https(value.coverImage));
}

function isEventMedia(value: unknown): value is EventMedia {
  return object(value) && ['image', 'video', 'gif', 'pdf'].some((type) => type === value.type) &&
    https(value.url) && typeof value.caption === 'string';
}

export function isCampusEvent(value: unknown): value is CampusEvent {
  return object(value) && isDocumentSegment(value.id) && isDocumentSegment(value.seriesId) &&
    isPositiveInteger(value.year) && nonempty(value.title) && instant(value.startAt) &&
    instant(value.endAt) && Date.parse(value.endAt) >= Date.parse(value.startAt) &&
    nonempty(value.venue) && strings(value, ['description', 'createdBy']) &&
    Array.isArray(value.media) && value.media.every(isEventMedia) &&
    ['upcoming', 'ongoing', 'completed'].some((status) => status === value.status);
}

export function isPyq(value: unknown): value is Pyq {
  return object(value) && isDocumentSegment(value.id) && isDocumentSegment(value.subjectCode) &&
    nonempty(value.subjectName) && isPositiveInteger(value.semester) && stringList(value.branches) &&
    (value.examType === 'mid' || value.examType === 'end') && isPositiveInteger(value.year) &&
    (value.term === undefined || value.term === 'spring' || value.term === 'autumn') &&
    (value.setNumber === undefined || (isPositiveInteger(value.setNumber) && Number.isSafeInteger(value.setNumber))) &&
    https(value.fileUrl) && (value.status === 'approved' || value.status === 'pending') &&
    nonempty(value.uploadedBy);
}

function isSemesterCourse(value: unknown): value is SemesterCourse {
  return object(value) && nonempty(value.name) && credit(value.credits) &&
    isGrade(value.grade);
}

export function isSavedSemester(value: unknown): value is SavedSemester {
  return object(value) && isPositiveInteger(value.semester) && Number.isSafeInteger(value.semester) && Array.isArray(value.courses) &&
    value.courses.every(isSemesterCourse);
}

export function isEventReminder(value: unknown): value is EventReminder {
  return object(value) && isDocumentSegment(value.eventId) && instant(value.remindAt) &&
    [1440, 60, 15].some((offset) => offset === value.offsetMinutes) && typeof value.notificationId === 'string';
}

export function isRecentItem(value: unknown): value is RecentItem {
  return object(value) && (value.kind === 'pyq' || value.kind === 'event') &&
    isDocumentSegment(value.id) && nonempty(value.title) && instant(value.viewedAt);
}

export function addRecentItem(items: readonly RecentItem[], item: RecentItem): RecentItem[] {
  const existing = items.find((value) => value.id === item.id && value.kind === item.kind);
  const latest = existing && Date.parse(existing.viewedAt) > Date.parse(item.viewedAt) ? existing : item;
  return [latest, ...items.filter((value) => value.id !== item.id || value.kind !== item.kind)]
    .sort((a, b) => Date.parse(b.viewedAt) - Date.parse(a.viewedAt))
    .slice(0, 20);
}


export function isEventAnnouncement(value: unknown): value is EventAnnouncement {
  return object(value) && isDocumentSegment(value.eventId) && nonempty(value.title) && nonempty(value.venue) && instant(value.publishedAt);
}
