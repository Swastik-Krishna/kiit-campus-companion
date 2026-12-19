import { Platform } from 'react-native';
import type { CampusEvent, EventReminder, TimetableSlot } from '../models/CampusRecords';
import type { ManagedReminder, Reminder } from '../models/Reminder';
import type { CollectionState } from './CachedCollection';
import { cancelReminder, getManagedReminders, reminderPermission, scheduleReminder, usesApproximateTiming } from './ReminderService';
import { editionReminder, sameReminder, weeklyClassReminder, type ClassReminderSettings } from '../utils/reminders';

export type EventReminderSnapshot = { items: EventReminder[]; known: boolean; removed: string[] };

export function planReminders(
  existing: ManagedReminder[],
  classes: CollectionState<TimetableSlot>,
  events: CollectionState<CampusEvent>,
  saved: EventReminderSnapshot,
  groupId: string,
  settings: ClassReminderSettings,
  now: Date,
) {
  const desired = new Map<string, Reminder>();
  const preserve = new Set<string>();
  const groupPrefix = 'class:' + groupId + ':';
  if (settings.enabled) {
    if (classes.status === 'ready') {
      for (const slot of classes.items) {
        const reminder = weeklyClassReminder(slot, groupId, settings.offsetMinutes, now);
        desired.set(reminder.key, reminder);
      }
    } else {
      for (const item of existing) if (item.key.startsWith(groupPrefix)) preserve.add(item.key);
    }
  }

  const eventIds = new Set(saved.items.map((record) => 'event:' + record.eventId));
  for (const record of saved.items) {
    const key = 'event:' + record.eventId;
    const event = events.items.find((item) => item.id === record.eventId);
    if (!event) {
      if (events.status !== 'ready' || events.cached) preserve.add(key);
      continue;
    }
    if (event.status === 'completed' || event.allDay) continue;
    const reminder = editionReminder(event, record.offsetMinutes);
    if (reminder.at > now) desired.set(key, reminder);
  }
  if (!saved.known) {
    for (const item of existing) {
      if (item.key.startsWith('event:') && !eventIds.has(item.key) && !saved.removed.includes(item.key.slice(6))) preserve.add(item.key);
    }
  }
  return { desired, preserve };
}

export async function reconcileNativeReminders(
  owner: string,
  classes: CollectionState<TimetableSlot>,
  events: CollectionState<CampusEvent>,
  saved: EventReminderSnapshot,
  groupId: string,
  settings: ClassReminderSettings,
  active: () => boolean,
) {
  const permission = await reminderPermission();
  const approximate = permission === 'granted' ? await usesApproximateTiming() : undefined;
  const matches = (item: ManagedReminder, target: Reminder) => sameReminder(item, target) && (approximate === undefined || item.approximate === approximate);
  const existing = await getManagedReminders(owner);
  const { desired, preserve } = planReminders(existing, classes, events, saved, groupId, settings, new Date());
  // iOS limits pending requests. Weekly class triggers use one request per slot.
  const capacity = Platform.OS === 'ios' ? Math.max(0, 64 - existing.filter(({ key }) => preserve.has(key)).length) : Infinity;
  const ordered = [...desired.values()].sort((a, b) => a.at.getTime() - b.at.getTime());
  const selected = new Map(ordered.slice(0, capacity).map((item) => [item.key, item]));
  for (const item of existing) {
    if (!active()) break;
    const target = selected.get(item.key);
    if (!preserve.has(item.key) && (!target || !matches(item, target))) await cancelReminder(owner, item.key);
  }
  if (permission === 'granted') {
    for (const target of selected.values()) {
      if (!active()) break;
      if (existing.some((item) => item.key === target.key && matches(item, target))) continue;
      await scheduleReminder(owner, target, false);
    }
  }
  return { permission, scheduled: await getManagedReminders(owner), limited: ordered.length > capacity };
}
