import { useState } from 'react';
import { Linking, Pressable, Switch, Text, View } from 'react-native';
import { remindersSupported } from '../services/ReminderService';
import { useTheme } from '../theme/theme';
import { classReminderOffsets, webReminderNotice, type ClassReminderSettings } from '../utils/reminders';
import { useReminders } from './RemindersProvider';
import { ProfileButton } from './ProfileButton';
import { SkeletonList } from './Skeleton';

export function ReminderNotice() {
  const { colors, typography } = useTheme();
  if (remindersSupported) return null;
  return <Text style={[typography.body, { color: colors.muted }]}>{webReminderNotice}</Text>;
}

export function ClassReminderSettingsCard() {
  return remindersSupported ? <NativeClassReminderSettings /> : <ReminderNotice />;
}

function NativeClassReminderSettings() {
  const { colors, spacing, typography } = useTheme();
  const { settings, permission, scheduled, busy, limited, failed, updateSettings, allowNotifications, retry, makePrecise } = useReminders();
  const [error, setError] = useState('');
  const classCount = scheduled.filter(({ key }) => key.startsWith('class:')).length;
  const approximate = scheduled.some((item) => item.approximate);

  async function save(value: ClassReminderSettings) {
    setError('');
    try { await updateSettings(value); }
    catch { setError('Could not save your reminder settings. Try again.'); }
  }

  if (!settings) return failed ? <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>Could not load reminder settings. Reopen the app to retry.</Text> : <SkeletonList label="Loading reminder settings" />;
  return (
    <View style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 18, padding: spacing.md, gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>Class reminders</Text>
        <Switch accessibilityLabel="Automatic class reminders" value={settings.enabled} disabled={busy}
          trackColor={{ false: colors.border, true: colors.accent }} onValueChange={(enabled) => { void save({ ...settings, enabled }); }} />
      </View>
      {settings.enabled && (
        <>
          <Text style={[typography.body, { color: colors.muted }]}>Remind me before every class</Text>
          <View role="group" accessibilityLabel="Class reminder timing" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {classReminderOffsets.map((offset) => (
              <Pressable key={offset} accessibilityRole="button" accessibilityState={{ selected: settings.offsetMinutes === offset, disabled: busy }}
                disabled={busy} onPress={() => { void save({ ...settings, offsetMinutes: offset }); }}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm, borderWidth: 1, borderRadius: 12,
                  borderColor: settings.offsetMinutes === offset ? colors.accent : colors.border, backgroundColor: settings.offsetMinutes === offset ? colors.accentSurface : colors.control }}>
                <Text style={[typography.label, { color: settings.offsetMinutes === offset ? colors.accent : colors.text }]}>{offset === 0 ? 'At start' : offset + ' min'}</Text>
              </Pressable>
            ))}
          </View>
          {permission === 'permission-denied' && <ProfileButton label="Allow notifications" disabled={busy} onPress={() => { void allowNotifications().catch(() => setError('Could not request permission.')); }} />}
          {permission === 'notifications-disabled' && <ProfileButton label="Open notification settings" onPress={() => { void Linking.openSettings().catch(() => setError('Could not open settings.')); }} />}
          {permission === 'granted' && <Text accessibilityLiveRegion="polite" style={[typography.label, { color: colors.muted }]}>{classCount} weekly class reminders scheduled</Text>}
        </>
      )}
      {approximate && <ProfileButton label="Enable exact timing" disabled={busy} onPress={() => { void makePrecise().then((granted) => { if (!granted) setError('Exact timing is currently unavailable.'); }).catch(() => setError('Could not enable exact timing.')); }} />}
      {limited && <Text style={[typography.label, { color: colors.muted }]}>Your device schedules up to 64 pending reminders. Open the app regularly to refresh them.</Text>}
      {failed && <ProfileButton label="Retry notification sync" disabled={busy} onPress={retry} />}
      {error && <Text accessibilityRole="alert" style={[typography.label, { color: colors.error }]}>{error}</Text>}
    </View>
  );
}
