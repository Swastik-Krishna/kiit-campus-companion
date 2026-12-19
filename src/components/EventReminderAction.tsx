import { useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { CampusEvent, EventReminder } from '../models/CampusRecords';
import type { ReminderResult } from '../models/Reminder';
import { remindersSupported } from '../services/ReminderService';
import { useTheme } from '../theme/theme';
import { editionReminder, eventReminderOffsets, formatReminder } from '../utils/reminders';
import { AppIcon } from './AppIcon';
import { ProfileButton } from './ProfileButton';
import { useReminders } from './RemindersProvider';

const messages: Record<Exclude<ReminderResult['status'], 'scheduled'>, string> = {
  'permission-denied': 'Allow notifications to set a reminder.',
  'notifications-disabled': 'Enable notifications in your device settings.',
  past: 'This reminder time has passed.',
  unavailable: 'Local reminders are available on iOS and Android.',
};

export function EventReminderAction({ event }: { event: CampusEvent }) {
  return remindersSupported ? <NativeEventReminderAction event={event} /> : null;
}

function NativeEventReminderAction({ event }: { event: CampusEvent }) {
  const { colors, spacing, typography } = useTheme();
  const { scheduled, saved, now, busy, scheduleEvent, cancelEvent, makePrecise } = useReminders();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState(false);
  const existing = scheduled.find((entry) => entry.key === 'event:' + event.id);
  const selected = saved.find((record) => record.eventId === event.id);
  const hasReminder = !!selected || !!existing;
  const upcoming = !event.allDay && event.status !== 'completed' && Date.parse(event.startAt) > now;
  if (!upcoming && !hasReminder) return null;

  function close() { if (!busy) { setOpen(false); setError(''); setSettings(false); } }

  async function choose(offset: EventReminder['offsetMinutes']) {
    setError('');
    setSettings(false);
    try {
      const result = await scheduleEvent(event, offset);
      if (result?.status === 'scheduled') setOpen(false);
      else if (result) {
        setError(messages[result.status]);
        setSettings(result.status === 'notifications-disabled');
      }
    } catch { setError('Could not save the reminder. Try again.'); }
  }

  async function enablePrecise() {
    setError('');
    try {
      const result = await makePrecise();
      if (!result) setError('Exact timing is currently unavailable.');
      else setOpen(false);
    } catch { setError('Could not enable exact timing. Try again.'); }
  }

  async function remove() {
    setError('');
    try { await cancelEvent(event.id); setOpen(false); }
    catch { setError('Could not cancel the reminder. Try again.'); }
  }

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${hasReminder ? 'Manage' : 'Set'} reminder for ${event.title}`} accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.bell, { backgroundColor: hasReminder || pressed ? colors.accentSurface : colors.control, borderColor: colors.border }]}>
        <AppIcon name={hasReminder ? 'notifications' : 'notifications-outline'} size={22} color={colors.accent} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.overlay}>
          <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.text, opacity: 0.45 }]} accessibilityRole="button" accessibilityLabel="Close reminder choices" onPress={close} />
          <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.surface, padding: spacing.lg, gap: spacing.md }]}>
            <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>Event reminder</Text>
            <Text style={[typography.body, { color: colors.muted }]}>{event.title}</Text>
            {existing && <Text style={[typography.label, { color: colors.accent }]}>{existing.approximate ? 'Scheduled around ' : 'Scheduled for '}{formatReminder(existing.at)}</Text>}
            {selected && !existing && <Text style={[typography.label, { color: colors.muted }]}>{upcoming && editionReminder(event, selected.offsetMinutes).at.getTime() > now ? 'Saved reminder · awaiting device scheduling' : 'Reminder time has passed'}</Text>}
            {eventReminderOffsets.map(({ minutes, label }) => {
              const expired = editionReminder(event, minutes).at.getTime() <= now || !upcoming;
              return <ProfileButton key={minutes} label={label + (selected?.offsetMinutes === minutes ? ' · Selected' : '') + (expired ? ' · Passed' : '')} disabled={busy || expired} onPress={() => { void choose(minutes); }} />;
            })}
            {existing?.approximate && <ProfileButton label="Enable exact timing" disabled={busy} onPress={() => { void enablePrecise(); }} />}
            {hasReminder && <ProfileButton label="Cancel reminder" disabled={busy} onPress={() => { void remove(); }} />}
            {error && <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>{error}</Text>}
            {settings && <ProfileButton label="Open settings" onPress={() => { void Linking.openSettings().catch(() => setError('Could not open settings.')); }} />}
            <ProfileButton label="Close" disabled={busy} onPress={close} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bell: { width: 46, height: 46, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 420, borderRadius: 22 },
});
