import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import type { CampusEvent, EventReminder } from '../models/CampusRecords';
import type { ReminderPermission, ScheduledReminder } from '../models/Reminder';
import { editionReminder, readClassReminderSettings, reminderIdentifier, type ClassReminderSettings } from '../utils/reminders';
import { timetableGroupId } from '../utils/recordValidation';
import { useCampusData } from './CampusDataProvider';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { AuthService } from '../services/AuthService';
import { StorageService } from '../services/StorageService';
import { reconcileNativeReminders, type EventReminderSnapshot } from '../services/ReminderReconciliation';
import {
  cancelReminder, clearOtherReminders, configureReminders, getManagedReminders,
  reminderPermission, remindersSupported, requestPreciseReminders, scheduleReminder,
} from '../services/ReminderService';

const emptySnapshot: EventReminderSnapshot = { items: [], known: false, removed: [] };
// One device queue also serializes work across account changes.
let operations: Promise<unknown> = Promise.resolve();
function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = operations.then(operation);
  operations = result.catch(() => {});
  return result;
}

function useReminderController(owner: string) {
  const { activity, timetable, campusEvents, group, userKey } = useCampusData();
  const classes = useCampusRecordCollection(timetable);
  const events = useCampusRecordCollection(campusEvents);
  const groupId = timetableGroupId(group);
  const storageKey = userKey + ':class-reminder-settings';
  const [settings, setSettings] = useState<ClassReminderSettings | null>(null);
  const [saved, setSaved] = useState(emptySnapshot);
  const [scheduled, setScheduled] = useState<ScheduledReminder[]>([]);
  const [permission, setPermission] = useState<ReminderPermission>();
  const [limited, setLimited] = useState(false);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const changing = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    if (!remindersSupported) return;
    active.current = true;
    configureReminders();
    void enqueue(() => clearOtherReminders(owner)).catch(() => setFailed(true));
    void StorageService.read(storageKey).then(readClassReminderSettings).then((value) => {
      if (active.current) setSettings(value);
    }).catch(() => { if (active.current) setFailed(true); });

    let mounted = true;
    function refreshSaved() {
      void activity.eventReminders().then((value) => {
        if (mounted) setSaved(value);
      }).catch(() => { if (mounted) setFailed(true); });
    }
    refreshSaved();
    const unsubscribe = activity.subscribeReminders(refreshSaved);
    const refreshTime = () => { if (AppState.currentState !== 'background') setNow(Date.now()); };
    const interval = setInterval(refreshTime, 60_000);
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') refreshTime(); });
    return () => {
      active.current = false;
      mounted = false;
      unsubscribe();
      clearInterval(interval);
      listener.remove();
      // Clear private alerts after the authenticated session ends.
      const uid = owner.slice(owner.indexOf(':') + 1);
      if (AuthService.currentUser()?.uid !== uid) void enqueue(async () => {
        for (const item of await getManagedReminders(owner)) await cancelReminder(owner, item.key);
      }).catch(() => {});
    };
  }, [activity, owner, storageKey]);

  useEffect(() => {
    if (!remindersSupported || !settings) return;
    const version = ++generation.current;
    let cancelled = false;
    const current = () => !cancelled && active.current && version === generation.current;
    void enqueue(async () => {
      if (!current()) return;
      const result = await reconcileNativeReminders(owner, classes, events, saved, groupId, settings, current);
      if (current()) {
        setScheduled(result.scheduled);
        setPermission(result.permission);
        setLimited(result.limited);
        setFailed(false);
      }
    }).catch(() => { if (current()) setFailed(true); });
    return () => { cancelled = true; };
  }, [owner, classes, events, saved, groupId, settings, now]);

  async function change<T>(operation: () => Promise<T>): Promise<T | undefined> {
    if (changing.current) return;
    changing.current = true;
    setBusy(true);
    generation.current++;
    try {
      return await enqueue(async () => active.current ? operation() : undefined);
    } finally {
      changing.current = false;
      if (active.current) { setBusy(false); setNow(Date.now()); }
    }
  }

  return {
    scheduled, saved: saved.items, now, busy, settings, permission, limited, failed,
    updateSettings: (value: ClassReminderSettings) => change(async () => {
      await StorageService.write(storageKey, value);
      setSettings(value);
      if (value.enabled) setPermission(await reminderPermission(true));
    }),
    allowNotifications: () => change(async () => { setPermission(await reminderPermission(true)); }),
    retry: () => { setNow(Date.now()); },
    scheduleEvent: (event: CampusEvent, offset: EventReminder['offsetMinutes']) => change(async () => {
      const reminder = editionReminder(event, offset);
      const permission = await reminderPermission(true);
      if (permission !== 'granted') return { status: permission } as const;
      if (reminder.at.getTime() <= Date.now()) return { status: 'past' } as const;
      await activity.saveReminder({ eventId: event.id, offsetMinutes: offset, remindAt: reminder.at.toISOString(), notificationId: reminderIdentifier(owner, reminder.key) });
      const result = await scheduleReminder(owner, reminder, false);
      if (result.status === 'scheduled') setScheduled((current) => [...current.filter(({ key }) => key !== reminder.key), result.reminder]);
      return result;
    }),
    cancelEvent: (eventId: string) => change(async () => {
      await activity.removeReminder(eventId);
      await cancelReminder(owner, 'event:' + eventId);
      setScheduled((current) => current.filter(({ key }) => key !== 'event:' + eventId));
    }),
    makePrecise: () => change(async () => {
      if (!(await requestPreciseReminders())) return false;
      return true;
    }),
  };
}

const RemindersContext = createContext<ReturnType<typeof useReminderController> | null>(null);

export function RemindersProvider({ owner, children }: PropsWithChildren<{ owner: string }>) {
  const controller = useReminderController(owner);
  return <RemindersContext.Provider value={controller}>{children}</RemindersContext.Provider>;
}

export function useReminders() {
  const context = useContext(RemindersContext);
  if (!context) throw new Error('Reminders require a campus session.');
  return context;
}
