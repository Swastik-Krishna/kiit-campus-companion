import type { CampusEvent, EventMedia, EventSeries } from '../models/CampusRecords';
import type { Event } from '../models/Event';
import { getCampusDate } from './events';

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const dateBadge = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' });

export function editionStatus(event: CampusEvent, now: Date): CampusEvent['status'] {
  if (event.status === 'completed' || Date.parse(event.endAt) <= now.getTime()) return 'completed';
  return Date.parse(event.startAt) <= now.getTime() ? 'ongoing' : 'upcoming';
}

export function groupCampusEvents(events: readonly CampusEvent[], now: Date) {
  const today: CampusEvent[] = [];
  const upcoming: CampusEvent[] = [];
  const completed: CampusEvent[] = [];
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  for (const event of [...events].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))) {
    if (editionStatus(event, now) === 'completed') completed.push(event);
    else if (Date.parse(event.startAt) < tomorrow) today.push(event);
    else upcoming.push(event);
  }
  return { today, upcoming, completed: completed.reverse() };
}

export function completedHistory(events: readonly CampusEvent[], series: readonly EventSeries[], now: Date) {
  const groups = new Map<string, { id: string; name: string; years: Map<number, CampusEvent[]> }>();
  for (const event of groupCampusEvents(events, now).completed) {
    const group = groups.get(event.seriesId) ?? { id: event.seriesId, name: series.find((item) => item.id === event.seriesId)?.name ?? event.title, years: new Map() };
    const entries = group.years.get(event.year) ?? [];
    entries.push(event);
    group.years.set(event.year, entries);
    groups.set(event.seriesId, group);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name)).map(({ id, name, years }) => ({
    id, name, years: [...years.entries()].sort(([a], [b]) => b - a).map(([year, editions]) => ({ year, editions })),
  }));
}

export function previousEditions(events: readonly CampusEvent[], current: CampusEvent) {
  return events.filter((event) => event.seriesId === current.seriesId && event.year < current.year && event.id !== current.id)
    .sort((a, b) => b.year - a.year || Date.parse(b.startAt) - Date.parse(a.startAt));
}

export function latestEdition(events: readonly CampusEvent[], seriesId: string) {
  return events.filter((event) => event.seriesId === seriesId).sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt))[0];
}

export function editionDateBadge(event: CampusEvent) {
  const date = new Date(event.startAt);
  const parts = event.allDay ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' }).formatToParts(date) : dateBadge.formatToParts(date);
  return { day: parts.find((part) => part.type === 'day')?.value ?? '', month: parts.find((part) => part.type === 'month')?.value ?? '' };
}

export function editionDateLabel(event: CampusEvent) {
  const start = new Date(event.startAt);
  const end = new Date(event.endAt);
  if (event.allDay) return `${new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }).format(start)} · All day`;
  const first = `${dateFormat.format(start)} · ${timeFormat.format(start)}`;
  return start.toDateString() === end.toDateString() ? `${first} – ${timeFormat.format(end)}` : `${first} – ${dateFormat.format(end)} · ${timeFormat.format(end)}`;
}

export function editionImage(event: CampusEvent, series?: EventSeries) {
  return event.media.find((item) => item.type === 'image' || item.type === 'gif')?.url || series?.coverImage;
}

// Preserve events created with the earlier date-only model without inventing a start time.
export function legacyEdition(event: Event): CampusEvent {
  const startAt = new Date(`${event.date}T00:00:00+05:30`);
  const endAt = new Date(startAt.getTime() + 86400000);
  return { id: event.id, seriesId: `legacy-${event.id}`, year: Number(event.date.slice(0, 4)), title: event.name,
    startAt: startAt.toISOString(), endAt: endAt.toISOString(), venue: event.location, description: event.description,
    media: [], status: 'upcoming', createdBy: 'legacy', allDay: true };
}

export function parseCampusDateTime(value: string): string | undefined {
  const match = /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return;
  const date = new Date(`${match[1]}T${match[2]}:${match[3]}:00+05:30`);
  if (!Number.isFinite(date.getTime()) || getCampusDate(date) !== match[1]) return;
  return date.toISOString();
}

export function cloneEdition(source: CampusEvent, startAt: string, endAt: string, uid: string, now: Date): CampusEvent {
  const start = Date.parse(startAt);
  const end = Date.parse(endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || start <= Date.parse(source.startAt)) {
    throw new Error('Choose dates after the latest edition, with the end after the start.');
  }
  const year = Number(getCampusDate(new Date(start)).slice(0, 4));
  const { allDay: _legacy, ...fields } = source;
  const edition: CampusEvent = { ...fields, id: `${source.seriesId}_${new Date(start).toISOString().replace(/[:.]/g, '-')}`, year, startAt: new Date(start).toISOString(), endAt: new Date(end).toISOString(), createdBy: uid, status: 'upcoming' };
  return { ...edition, status: editionStatus(edition, now) };
}

export function isDriveShareLink(url: string) {
  try { return new URL(url).hostname === 'drive.google.com'; } catch { return false; }
}

// Public Drive shares may be playable only in the browser; retain the original link as a fallback.
export function eventMediaSource(media: Pick<EventMedia, 'url' | 'type'>): string {
  if (media.type !== 'image' && media.type !== 'gif') return media.url;
  if (!isDriveShareLink(media.url)) return media.url;
  const url = new URL(media.url);
  const id = url.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get('id');
  return id && /^[\w-]+$/.test(id) ? `https://drive.google.com/uc?export=view&id=${id}` : media.url;
}
