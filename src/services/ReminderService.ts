import {
  AndroidImportance,
  IosAuthorizationStatus,
  SchedulableTriggerInputTypes,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getExactAlarmPermissionsAsync,
  getPermissionsAsync,
  requestExactAlarmPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationPermissionsStatus,
} from 'expo-notifications';
import { Platform } from 'react-native';
import type { ManagedReminder, Reminder, ReminderPermission, ReminderResult, ScheduledReminder } from '../models/Reminder';
import { nextWeeklyOccurrence, reminderIdentifier } from '../utils/reminders';

export const remindersSupported = Platform.OS === 'ios' || Platform.OS === 'android';

const channelId = 'campus-reminders';

function allowsNotifications(settings: NotificationPermissionsStatus): boolean {
  const iosStatus = settings.ios?.status;
  return settings.granted ||
    iosStatus === IosAuthorizationStatus.PROVISIONAL ||
    iosStatus === IosAuthorizationStatus.EPHEMERAL;
}

export function configureReminders() {
  if (!remindersSupported) return;
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function getScheduledReminders(owner: string): Promise<ScheduledReminder[]> {
  if (!remindersSupported) return [];
  const notifications = await getAllScheduledNotificationsAsync();

  return notifications.flatMap((notification) => {
    const { owner: scheduledOwner, key, at, approximate } = notification.content.data ?? {};
    if (scheduledOwner !== owner || typeof key !== 'string' || typeof at !== 'number' || !Number.isFinite(at)) {
      return [];
    }
    return [{ key, at, approximate: approximate === true }];
  });
}

export async function reminderPermission(prompt = false): Promise<ReminderPermission> {
  if (!remindersSupported) return 'unavailable';

  if (Platform.OS === 'android') {
    const channel = await setNotificationChannelAsync(channelId, {
      name: 'Campus reminders',
      importance: AndroidImportance.DEFAULT,
    });
    if (channel?.importance === AndroidImportance.NONE) {
      return 'notifications-disabled';
    }
  }

  let permissions = await getPermissionsAsync();
  if (!allowsNotifications(permissions) && permissions.canAskAgain && prompt) {
    permissions = await requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } });
  }
  if (!allowsNotifications(permissions)) {
    return permissions.canAskAgain ? 'permission-denied' : 'notifications-disabled';
  }

  return 'granted';
}

export async function scheduleReminder(owner: string, reminder: Reminder, prompt = true): Promise<ReminderResult> {
  const initialAt = reminder.at.getTime();
  if (!remindersSupported) return { status: 'unavailable' };
  if (!Number.isFinite(initialAt) || initialAt <= Date.now()) return { status: 'past' };
  const permission = await reminderPermission(prompt);
  if (permission !== 'granted') return { status: permission };
  const at = reminder.weekly ? nextWeeklyOccurrence(reminder.weekly, new Date()).getTime() : initialAt;
  const approximate = await usesApproximateTiming();
  // Permission prompts may have stayed open past the requested time.
  if (at <= Date.now()) return { status: 'past' };

  await scheduleNotificationAsync({
    identifier: reminderIdentifier(owner, reminder.key),
    content: {
      title: reminder.title,
      body: reminder.body,
      sound: 'default',
      data: { owner, key: reminder.key, at, approximate, ...(reminder.weekly ? { weekly: reminder.weekly } : {}) },
    },
    trigger: reminder.weekly ? { type: SchedulableTriggerInputTypes.WEEKLY, ...reminder.weekly, channelId } : {
      type: SchedulableTriggerInputTypes.DATE,
      date: reminder.at,
      channelId,
    },
  });

  return { status: 'scheduled', reminder: { key: reminder.key, at, approximate } };
}

export async function cancelReminder(owner: string, key: string): Promise<void> {
  if (remindersSupported) await cancelScheduledNotificationAsync(reminderIdentifier(owner, key));
}

export async function requestPreciseReminders(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;

  const permissions = await getExactAlarmPermissionsAsync();
  if (permissions.granted) return true;
  if (!permissions.canAskAgain) return false;
  return (await requestExactAlarmPermissionsAsync()).granted;
}

export async function getManagedReminders(owner: string): Promise<ManagedReminder[]> {
  if (!remindersSupported) return [];
  const notifications = await getAllScheduledNotificationsAsync();
  return notifications.flatMap(({ content }) => {
    const { owner: account, key, at, approximate, weekly } = content.data ?? {};
    if (account !== owner || typeof key !== 'string' || typeof at !== 'number') return [];
    const recurrence = weekly && typeof weekly === 'object' &&
      'weekday' in weekly && typeof weekly.weekday === 'number' &&
      'hour' in weekly && typeof weekly.hour === 'number' &&
      'minute' in weekly && typeof weekly.minute === 'number'
      ? { weekday: weekly.weekday, hour: weekly.hour, minute: weekly.minute } : undefined;
    return [{ key, at, approximate: approximate === true, title: content.title ?? '', body: content.body ?? '', weekly: recurrence }];
  });
}

export async function clearOtherReminders(owner: string): Promise<void> {
  if (!remindersSupported) return;
  for (const notification of await getAllScheduledNotificationsAsync()) {
    if (notification.identifier.startsWith('kiit-campus:') && notification.content.data?.owner !== owner) {
      await cancelScheduledNotificationAsync(notification.identifier);
    }
  }
}

export async function usesApproximateTiming(): Promise<boolean> {
  return Platform.OS === 'android' && !(await getExactAlarmPermissionsAsync()).granted;
}
