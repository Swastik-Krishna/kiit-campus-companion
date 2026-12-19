import type { EventAnnouncement } from '../models/CampusRecords';
export const eventPushConfigured = false;
export async function registerEventPush(_uid: string) { return false; }
export async function removeEventPush(_uid: string) {}
export async function showEventAnnouncement(_event: EventAnnouncement) {}
export function listenToEventAnnouncements(_open: (id: string) => void) { return () => {}; }
