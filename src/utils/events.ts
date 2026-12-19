import type { Event } from '../models/Event';

const campusCalendar = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const displayDate = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function getCampusDate(now: Date): string {
  const { year, month, day } = Object.fromEntries(
    campusCalendar.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  return [year, month, day].join('-');
}

export function formatEventDate(date: string): string {
  return displayDate.format(new Date(date + 'T00:00:00Z'));
}

export function groupEvents(events: readonly Event[], today: string) {
  const upcoming: Event[] = [];
  const past: Event[] = [];

  // ISO calendar dates sort chronologically, including events taking place today.
  const chronological = [...events].sort((first, second) => first.date.localeCompare(second.date));
  for (const event of chronological) {
    (event.date >= today ? upcoming : past).push(event);
  }

  return { upcoming, past: past.reverse() };
}
