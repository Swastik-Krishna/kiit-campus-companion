import Constants from 'expo-constants';
import {
  addNotificationResponseReceivedListener, clearLastNotificationResponseAsync, getExpoPushTokenAsync,
  getLastNotificationResponseAsync, scheduleNotificationAsync, unregisterForNotificationsAsync,
} from 'expo-notifications';
import { deleteDoc, doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import type { EventAnnouncement } from '../models/CampusRecords';
import { isDocumentSegment } from '../utils/recordValidation';
import { getCampusFirestore } from './firestoreAccess';
import { StorageService } from './StorageService';

const deviceKey = 'kiit-campus:event-push-device';
const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
export const eventPushConfigured = process.env.EXPO_PUBLIC_EVENT_PUSH_ENABLED === 'true' && typeof projectId === 'string' && !!projectId;

async function deviceId() {
  const saved = await StorageService.read(deviceKey);
  if (typeof saved === 'string' && isDocumentSegment(saved)) return saved;
  const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);
  await StorageService.write(deviceKey, id);
  return id;
}

export async function registerEventPush(uid: string): Promise<boolean> {
  if (!eventPushConfigured) return false;
  const token = (await getExpoPushTokenAsync({ projectId })).data;
  const id = await deviceId();
  const database = getCampusFirestore(uid);
  await runTransaction(database, async (transaction) => {
    transaction.set(doc(database, 'users', uid, 'eventPushTokens', id), { token, updatedAt: serverTimestamp() });
  });
  return true;
}

export async function removeEventPush(uid: string): Promise<void> {
  if (!eventPushConfigured) return;
  const id = await StorageService.read(deviceKey);
  // A connectivity problem must not prevent signing out.
  const removal = typeof id === 'string' ? deleteDoc(doc(getCampusFirestore(uid), 'users', uid, 'eventPushTokens', id)).catch(() => {}) : Promise.resolve();
  const unregister = unregisterForNotificationsAsync().catch(() => {});
  await Promise.race([Promise.all([removal, unregister]), new Promise<void>((resolve) => setTimeout(resolve, 1500))]);
}

export async function showEventAnnouncement(event: EventAnnouncement): Promise<void> {
  await scheduleNotificationAsync({ content: {
    title: 'New campus event', body: event.title + ' · ' + event.venue, sound: 'default',
    data: { kind: 'event-announcement', eventId: event.eventId },
  }, trigger: null });
}

export function listenToEventAnnouncements(open: (id: string) => void) {
  let active = true;
  function handle(response: Awaited<ReturnType<typeof getLastNotificationResponseAsync>>) {
    const data = response?.notification.request.content.data;
    if (active && data?.kind === 'event-announcement' && isDocumentSegment(data.eventId)) {
      open(data.eventId);
      void clearLastNotificationResponseAsync().catch(() => {});
    }
  }
  const subscription = addNotificationResponseReceivedListener(handle);
  void getLastNotificationResponseAsync().then(handle).catch(() => {});
  return () => { active = false; subscription.remove(); };
}
