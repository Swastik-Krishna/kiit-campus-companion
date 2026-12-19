import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { TimetableSlot } from '../models/CampusRecords';
import { daysOfWeek } from '../models/Subject';
import type { RequestState } from '../services/TimetableRequestService';
import { useTheme } from '../theme/theme';
import { currentAndNext, slotsForDay } from '../utils/schedule';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { useDeviceTime } from '../utils/useDeviceTime';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { EmptyState } from './EmptyState';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ProfileButton } from './ProfileButton';
import { ClassReminderSettingsCard } from './ReminderAction';
import { SkeletonList } from './Skeleton';

export function Timetable() {
  const { colors, spacing, typography } = useTheme();
  const { timetable, timetableRequest, group } = useCampusData();
  const router = useRouter();
  const now = useDeviceTime();
  const [selectedDay, setSelectedDay] = useState(now.getDay());
  const state = useCampusRecordCollection(timetable);
  const dayName = daysOfWeek[(selectedDay + 6) % 7];
  const classes = slotsForDay(state.items, selectedDay);
  const { current, next } = currentAndNext(state.items, now);

  return (
    <Page>
      <PageHeader title="Classes" variant="plain" description={`${group.branch} · Semester ${group.semester} · Section ${group.section}`} />
      <ClassReminderSettingsCard />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Day of the week" contentContainerStyle={[styles.days, { gap: spacing.xs }]}>
        {daysOfWeek.map((day, index) => {
          const number = (index + 1) % 7;
          const selected = number === selectedDay;
          return (
            <Pressable key={day} accessibilityRole="button" accessibilityLabel={day}
              {...Platform.select({ web: { 'aria-pressed': selected }, default: { accessibilityState: { selected } } })}
              onPress={() => setSelectedDay(number)}
              style={({ pressed }) => [styles.day, {
                borderColor: selected ? colors.accent : colors.border,
                backgroundColor: selected ? colors.accentSurface : pressed ? colors.control : colors.surface,
                paddingHorizontal: spacing.xs,
              }]}
            >
              <Text style={[typography.label, { color: selected ? colors.accent : colors.text }]}>{day.slice(0, 3)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {state.status === 'loading' ? <SkeletonList label="Loading classes" /> : state.status === 'unavailable' ? (
        <View style={{ gap: spacing.md }}>
          <EmptyState icon="cloud-offline-outline" message="Could not load your timetable. Check your connection and academic details in Profile, then try again." />
          <ProfileButton label="Try again" onPress={() => { void timetable.refresh().catch(() => {}); }} />
        </View>
      ) : state.items.length === 0 ? (
        <View style={{ gap: spacing.md }}>
          <EmptyState icon="calendar-outline" message="No timetable has been published for these academic details. Check your branch, semester and section, or request your timetable." />
          <ProfileButton label="Check academic details" onPress={() => router.push('/profile')} />
          <RequestTimetable service={timetableRequest} />
          {state.cached && <Text style={[typography.label, { color: colors.muted }]}>Showing the last saved timetable.</Text>}
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={styles.headingRow}>
            <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>{dayName}{selectedDay === now.getDay() ? ' · Today' : ''}</Text>
            <Text style={[typography.label, { color: colors.muted }]}>{classes.length} {classes.length === 1 ? 'class' : 'classes'}</Text>
          </View>
          {state.cached && <Text style={[typography.label, { color: colors.muted }]}>Showing the last saved timetable.</Text>}
          {classes.length ? (
            <View role="list" accessibilityLabel={`${dayName} classes`} style={{ gap: spacing.sm }}>
              {classes.map((slot) => (
                <ClassCard key={slot.id} slot={slot} status={selectedDay === now.getDay() ? current?.id === slot.id ? 'Now' : next?.id === slot.id ? 'Next' : undefined : undefined} />
              ))}
            </View>
          ) : <EmptyState icon="calendar-outline" message="No classes scheduled for this day." />}
        </View>
      )}
    </Page>
  );
}

function RequestTimetable({ service }: { service: ReturnType<typeof useCampusData>['timetableRequest'] }) {
  const { colors, spacing, typography } = useTheme();
  const [result, setResult] = useState<{ service: typeof service; state: RequestState }>();
  const state = result?.service === service ? result.state : 'loading';
  const [error, setError] = useState(false);
  useEffect(() => service.subscribe((value) => setResult({ service, state: value })), [service]);
  return (
    <View style={{ gap: spacing.sm }}>
      {state === 'queued' ? <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.accent }]}>Request saved. It will be sent when you’re online.</Text> : state === 'sent' ? <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.accent }]}>Timetable request sent.</Text> : (
        <ProfileButton primary label="Request timetable" disabled={state === 'loading'} onPress={() => {
          setError(false);
          void service.request().catch(() => setError(true));
        }} />
      )}
      {error && <Text accessibilityRole="alert" style={[typography.label, { color: colors.error }]}>Could not save your request. Try again.</Text>}
    </View>
  );
}

function ClassCard({ slot, status }: { slot: TimetableSlot; status?: 'Now' | 'Next' }) {
  const { colors, spacing, typography } = useTheme();
  return (
    <View role="listitem" style={[styles.card, { backgroundColor: colors.surface, borderColor: status ? colors.accent : colors.border, padding: spacing.md, gap: spacing.md }]}>
      <View style={[styles.times, { gap: spacing.xs }]}>
        <Text accessibilityLabel={`Starts at ${slot.startTime}`} style={[typography.heading, { color: colors.accent }]}>{slot.startTime}</Text>
        <Text accessibilityLabel={`Ends at ${slot.endTime}`} style={[typography.label, { color: colors.muted }]}>{slot.endTime}</Text>
      </View>
      <View style={{ flex: 1, gap: spacing.xs }}>
        <View style={[styles.cardHeading, { gap: spacing.sm }]}>
          <Text style={[typography.label, { color: colors.muted }]}>{slot.subjectCode} · {slot.type === 'lab' ? 'Lab' : 'Theory'}</Text>
          {status && <Text style={[typography.label, styles.badge, { color: colors.accent, backgroundColor: colors.accentSurface }]}>{status}</Text>}
        </View>
        <Text style={[typography.heading, { color: colors.text }]}>{slot.subjectName}</Text>
        <View style={[styles.detail, { gap: spacing.xs }]}><AppIcon name="location-outline" size={17} color={colors.muted} /><Text style={[typography.body, { color: colors.muted, flex: 1 }]}>{slot.room}</Text></View>
        <View style={[styles.detail, { gap: spacing.xs }]}><AppIcon name="person-outline" size={17} color={colors.muted} /><Text style={[typography.body, { color: colors.muted, flex: 1 }]}>{slot.faculty}</Text></View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', flexGrow: 1 },
  day: { borderWidth: 1, borderRadius: 12, minHeight: 44, minWidth: 44, flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  card: { flexDirection: 'row', borderWidth: 1, borderRadius: 18 },
  times: { minWidth: 54, alignItems: 'flex-start' },
  cardHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  detail: { flexDirection: 'row', alignItems: 'center' },
});
