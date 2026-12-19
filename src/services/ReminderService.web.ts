import type { ManagedReminder, Reminder, ReminderPermission, ReminderResult, ScheduledReminder } from '../models/Reminder';

export const remindersSupported = false;
export function configureReminders() {}

export async function getScheduledReminders(_owner: string): Promise<ScheduledReminder[]> {
  return [];
}

export async function scheduleReminder(_owner: string, _reminder: Reminder, _prompt = true): Promise<ReminderResult> {
  return { status: 'unavailable' };
}

export async function cancelReminder(_owner: string, _key: string): Promise<void> {}

export async function requestPreciseReminders(): Promise<boolean> {
  return false;
}

export async function reminderPermission(_prompt = false): Promise<ReminderPermission> { return 'unavailable'; }
export async function getManagedReminders(_owner: string): Promise<ManagedReminder[]> { return []; }
export async function clearOtherReminders(_owner: string): Promise<void> {}

export async function usesApproximateTiming(): Promise<boolean> { return false; }
