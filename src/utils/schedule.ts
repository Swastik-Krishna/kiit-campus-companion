import type { CampusEvent, RecentItem, SavedSemester, TimetableSlot } from '../models/CampusRecords';
import { daysOfWeek, type Subject } from '../models/Subject';
import { summarizeGrades } from './semesterGrades';

function minutes(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

export function slotsForDay(slots: readonly TimetableSlot[], day: number) {
  return slots.filter((slot) => slot.day === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export function currentAndNext(slots: readonly TimetableSlot[], now: Date) {
  const today = slotsForDay(slots, now.getDay());
  const elapsed = now.getHours() * 60 + now.getMinutes();
  const current = today.find((slot) => minutes(slot.startTime) <= elapsed && elapsed < minutes(slot.endTime));
  const next = today.find((slot) => minutes(slot.startTime) > elapsed);
  return {
    today, current, next,
    minutesLeft: current ? minutes(current.endTime) - elapsed : 0,
    minutesToNext: next ? minutes(next.startTime) - elapsed : 0,
  };
}

export function durationLabel(value: number) {
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return hours ? `${hours} h${rest ? ` ${rest} min` : ''}` : `${rest} min`;
}

export function eventSummary(events: readonly CampusEvent[], now: Date) {
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const sorted = [...events].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  return {
    today: sorted.find((event) => Date.parse(event.startAt) < nextDay && Date.parse(event.endAt) >= startOfDay),
    next: sorted.find((event) => Date.parse(event.startAt) > now.getTime() && event.status !== 'completed'),
  };
}

export function recentPaper(items: readonly RecentItem[]) {
  return items.filter((item) => item.kind === 'pyq').sort((a, b) => Date.parse(b.viewedAt) - Date.parse(a.viewedAt))[0];
}

export function gradeSummary(semesters: readonly SavedSemester[]) {
  const { cgpa, latestSgpa } = summarizeGrades(semesters);
  return { cgpa, latestSgpa };
}

export function slotAsSubject(slot: TimetableSlot, groupId: string): Subject {
  return {
    id: groupId + ':' + slot.id, name: slot.subjectName, faculty: slot.faculty, room: slot.room,
    day: daysOfWeek[(slot.day + 6) % 7], startTime: slot.startTime, endTime: slot.endTime,
  };
}
