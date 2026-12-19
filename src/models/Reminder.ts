export type WeeklyReminder = { weekday: number; hour: number; minute: number };

export type Reminder = {
  key: string;
  title: string;
  body: string;
  at: Date;
  weekly?: WeeklyReminder;
};

export type ScheduledReminder = {
  key: string;
  at: number;
  approximate: boolean;
};

export type ReminderResult =
  | { status: 'scheduled'; reminder: ScheduledReminder }
  | { status: 'permission-denied' | 'notifications-disabled' | 'past' | 'unavailable' };

export type ManagedReminder = ScheduledReminder & { title: string; body: string; weekly?: WeeklyReminder };
export type ReminderPermission = 'granted' | 'permission-denied' | 'notifications-disabled' | 'unavailable';
