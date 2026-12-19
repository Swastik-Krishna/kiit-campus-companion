import { createContext, type PropsWithChildren, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StorageService } from '../services/StorageService';
import { eventPushConfigured, listenToEventAnnouncements, registerEventPush, removeEventPush, showEventAnnouncement } from '../services/EventPushService';
import { reminderPermission, remindersSupported } from '../services/ReminderService';
import { useTheme } from '../theme/theme';
import { editionStatus } from '../utils/eventEditions';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { useCampusData } from './CampusDataProvider';
import { ProfileButton } from './ProfileButton';

function useEventAlerts(uid: string) {
  const { userKey, announcements, campusEvents } = useCampusData();
  const noticeState = useCampusRecordCollection(announcements);
  const eventState = useCampusRecordCollection(campusEvents);
  const router = useRouter();
  const key = userKey + ':event-alerts';
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [registered, setRegistered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const work = useRef<Promise<unknown>>(Promise.resolve());
  function enqueue<T>(fn: () => Promise<T>) {
    const result = work.current.then(fn);
    work.current = result.catch(() => {});
    return result;
  }

  useEffect(() => {
    if (!remindersSupported) return;
    let active = true;
    void StorageService.read(key).then((value) => { if (active) setEnabled(value === true); }).catch(() => { if (active) setEnabled(false); });
    const unsubscribe = listenToEventAnnouncements((id) => router.push({ pathname: '/events/view', params: { id } }));
    return () => { active = false; unsubscribe(); };
  }, [key, router]);

  useEffect(() => {
    if (!remindersSupported || enabled !== true || !eventPushConfigured) return;
    let active = true;
    function register() {
      const operation = work.current.then(async () => {
        if (!active || await reminderPermission() !== 'granted') return false;
        return registerEventPush(uid);
      });
      work.current = operation.catch(() => {});
      void operation.then((value) => { if (active) setRegistered(value); }).catch(() => { if (active) setRegistered(false); });
    }
    register();
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') register(); });
    return () => { active = false; listener.remove(); };
  }, [enabled, uid]);

  useEffect(() => {
    if (!remindersSupported || enabled === null || noticeState.status !== 'ready' || noticeState.cached || eventState.status !== 'ready') return;
    const notices = noticeState.items;
    const activeIds = new Set(eventState.items.filter((event) => editionStatus(event, new Date()) !== 'completed').map((event) => event.id));
    const seenKey = key + ':seen';
    let active = true;
    // Record the first snapshot as a baseline, then alert on newly published active events.
    const operation = work.current.then(async () => {
      if (!active) return;
      const previous = await StorageService.read(seenKey);
      const known = new Set(Array.isArray(previous) ? previous : []);
      const allowed = enabled && !eventPushConfigured && await reminderPermission() === 'granted';
      if (Array.isArray(previous) && allowed) {
        for (const notice of notices) {
          if (!active) return;
          if (!known.has(notice.eventId) && activeIds.has(notice.eventId)) await showEventAnnouncement(notice);
        }
      }
      await StorageService.write(seenKey, notices.map((notice) => notice.eventId));
    });
    work.current = operation.catch(() => {});
    return () => { active = false; };
  }, [enabled, registered, noticeState, eventState, key]);

  async function change(value: boolean) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await enqueue(async () => {
        if (value && await reminderPermission(true) !== 'granted') {
          setError('Allow notifications in your device settings.');
          return;
        }
        await StorageService.write(key, value);
        setEnabled(value);
        if (!value) { await removeEventPush(uid); setRegistered(false); }
      });
    } catch { setError('Could not update event alerts. Try again.'); }
    finally { setBusy(false); }
  }
  return { enabled, registered, busy, error, change };
}

const Context = createContext<ReturnType<typeof useEventAlerts> | null>(null);

export function EventAlertProvider({ uid, children }: PropsWithChildren<{ uid: string }>) {
  const value = useEventAlerts(uid);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function EventAlertSettings() {
  const state = useContext(Context);
  const { colors, typography, spacing } = useTheme();
  if (!remindersSupported || !state) return null;
  return <View style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 20, padding: spacing.lg, gap: spacing.sm }}>
    <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>New event alerts</Text>
    <Text style={[typography.body, { color: colors.muted }]}>{state.registered ? 'Receive announcements when a campus event is published.' : eventPushConfigured && state.enabled ? 'Connecting to the event push service.' : 'Receive new-event alerts when campus data refreshes.'}</Text>
    <ProfileButton primary={!state.enabled} disabled={state.enabled === null || state.busy} label={state.enabled ? 'Disable new event alerts' : 'Enable new event alerts'} onPress={() => { void state.change(!state.enabled); }} />
    {state.error && <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>{state.error}</Text>}
  </View>;
}
