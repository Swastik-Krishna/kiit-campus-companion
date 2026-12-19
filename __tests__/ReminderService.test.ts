jest.mock('expo', () => ({ PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' } }));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { NONE: 0, DEFAULT: 3 },
  IosAuthorizationStatus: { PROVISIONAL: 3, EPHEMERAL: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date', WEEKLY: 'weekly' },
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExactAlarmPermissionsAsync: jest.fn(),
  requestExactAlarmPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
}));

import { PermissionStatus } from 'expo';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  cancelReminder,
  getScheduledReminders,
  requestPreciseReminders,
  scheduleReminder,
} from '../src/services/ReminderService';
import * as WebReminders from '../src/services/ReminderService.web';

const granted = { granted: true, canAskAgain: true, expires: 'never', status: PermissionStatus.GRANTED } as const;
const denied = { granted: false, canAskAgain: false, expires: 'never', status: PermissionStatus.DENIED } as const;
const reminder = {
  key: 'class:networks',
  title: 'Networks',
  body: 'Room C-204',
  at: new Date('2035-01-01T03:30:00Z'),
};
const owner = 'project:sample-user';

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(new Date('2034-12-31T00:00:00Z'));
  jest.mocked(Notifications.setNotificationChannelAsync).mockResolvedValue(null);
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(granted);
  jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue(granted);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('creates the Android channel before prompting and schedules a dated reminder', async () => {
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ ...denied, canAskAgain: true });
  jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue(granted);

  await expect(scheduleReminder(owner, reminder)).resolves.toEqual({
    status: 'scheduled',
    reminder: { key: reminder.key, at: reminder.at.getTime(), approximate: false },
  });
  expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith('campus-reminders', {
    name: 'Campus reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  expect(jest.mocked(Notifications.setNotificationChannelAsync).mock.invocationCallOrder[0])
    .toBeLessThan(jest.mocked(Notifications.requestPermissionsAsync).mock.invocationCallOrder[0]);
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith({
    identifier: 'kiit-campus:project%3Asample-user:class%3Anetworks',
    content: { title: reminder.title, body: reminder.body, sound: 'default', data: {
      owner, key: reminder.key, at: reminder.at.getTime(), approximate: false,
    } },
    trigger: { type: 'date', date: reminder.at, channelId: 'campus-reminders' },
  });
});

it('exposes approximate delivery when Android exact alarm access is denied', async () => {
  jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue(denied);
  await expect(scheduleReminder(owner, reminder)).resolves.toMatchObject({
    status: 'scheduled', reminder: { approximate: true },
  });
  expect(Notifications.requestExactAlarmPermissionsAsync).not.toHaveBeenCalled();
});

it('requests exact alarm access only when explicitly enabled', async () => {
  jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue({ ...denied, canAskAgain: true });
  jest.mocked(Notifications.requestExactAlarmPermissionsAsync).mockResolvedValue(granted);
  await expect(requestPreciseReminders()).resolves.toBe(true);
  expect(Notifications.requestExactAlarmPermissionsAsync).toHaveBeenCalledTimes(1);
});

it('does not schedule when notifications are denied or the time has passed', async () => {
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(denied);
  await expect(scheduleReminder(owner, reminder)).resolves.toEqual({ status: 'notifications-disabled' });
  await expect(scheduleReminder(owner, { ...reminder, at: new Date('2034-12-30') }))
    .resolves.toEqual({ status: 'past' });
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});

it('does not schedule if the reminder expires while the permission prompt is open', async () => {
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ ...denied, canAskAgain: true });
  jest.mocked(Notifications.requestPermissionsAsync).mockImplementation(async () => {
    jest.setSystemTime(reminder.at);
    return granted;
  });

  await expect(scheduleReminder(owner, reminder)).resolves.toEqual({ status: 'past' });
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});

it('lists the account’s native reminders and cancels by stable identifier', async () => {
  const request = (account: string): Notifications.NotificationRequest => ({
    identifier: account + reminder.key,
    content: {
      title: reminder.title, body: reminder.body, subtitle: null,
      categoryIdentifier: null, sound: 'default', image: null, threadIdentifier: null,
      data: { owner: account, key: reminder.key, at: reminder.at.getTime(), approximate: true },
    },
    trigger: null,
  });
  jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockResolvedValue([
    request(owner), request('another user'),
  ]);
  await expect(getScheduledReminders(owner)).resolves.toEqual([
    { key: reminder.key, at: reminder.at.getTime(), approximate: true },
  ]);
  await cancelReminder(owner, reminder.key);
  expect(Notifications.cancelScheduledNotificationAsync)
    .toHaveBeenCalledWith('kiit-campus:project%3Asample-user:class%3Anetworks');
});

it('degrades gracefully on the web without calling the native scheduler', async () => {
  expect(WebReminders.remindersSupported).toBe(false);
  await expect(WebReminders.scheduleReminder(owner, reminder)).resolves.toEqual({ status: 'unavailable' });
  await expect(WebReminders.getScheduledReminders(owner)).resolves.toEqual([]);
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});


it('schedules on iOS without using Android notification channels or exact alarm access', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  await expect(scheduleReminder(owner, reminder)).resolves.toMatchObject({
    status: 'scheduled', reminder: { approximate: false },
  });
  expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
  expect(Notifications.getExactAlarmPermissionsAsync).not.toHaveBeenCalled();
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
});


it('schedules weekly class triggers without requesting permission during automatic sync', async () => {
  const weekly = { weekday: 2, hour: 9, minute: 50 };
  await expect(scheduleReminder(owner, { ...reminder, weekly }, false)).resolves.toMatchObject({ status: 'scheduled' });
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({
    trigger: { type: 'weekly', ...weekly, channelId: 'campus-reminders' },
  }));
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  jest.clearAllMocks();
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ ...denied, canAskAgain: true });
  await expect(scheduleReminder(owner, { ...reminder, weekly }, false)).resolves.toEqual({ status: 'permission-denied' });
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});
