import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { groupCampusEvents } from '../utils/eventEditions';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { useDeviceTime } from '../utils/useDeviceTime';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { EmptyState } from './EmptyState';
import { EventAnnouncementBanner } from './EventAnnouncementBanner';
import { EventList, type EventListRow } from './EventList';
import { LinkPressable } from './LinkPressable';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ProfileButton } from './ProfileButton';
import { ReminderNotice } from './ReminderAction';
import { SkeletonList } from './Skeleton';

export function CampusEvents() {
  const { colors, spacing, typography } = useTheme();
  const { campusEvents, eventSeries } = useCampusData();
  const state = useCampusRecordCollection(campusEvents);
  const series = useCampusRecordCollection(eventSeries);
  const now = useDeviceTime();
  const grouped = groupCampusEvents(state.items, now);
  const rows: EventListRow[] = [];
  for (const [key, title, events] of [
    ['today', 'Today', grouped.today], ['upcoming', 'Upcoming', grouped.upcoming],
  ] as const) {
    rows.push({ kind: 'heading', key, title, major: true });
    if (events.length) rows.push(...events.map((event) => ({ kind: 'event' as const, key: `event:${event.id}`, event })));
    else rows.push({ kind: 'empty', key: key + '-empty', message: key === 'today' ? 'No active events today.' : `No ${key} events.` });
  }
  const header = (
    <View style={{ gap: spacing.md }}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}><PageHeader title="Events" description="Upcoming and ongoing campus events." /></View>
        <Link href="/events/history" asChild>
          <LinkPressable accessibilityLabel="Event history" feedbackStyle={({ pressed }) => [styles.history, { backgroundColor: pressed ? colors.accentSurface : colors.surface, borderColor: colors.border }]}>
            <AppIcon name="time-outline" size={19} color={colors.accent} />
            <Text style={[typography.label, { color: colors.accent }]}>History</Text>
          </LinkPressable>
        </Link>
      </View>
      <EventAnnouncementBanner />
      <ReminderNotice />
      {state.status === 'ready' && state.cached && <Text style={[typography.label, { color: colors.muted }]}>Showing last saved events.</Text>}
    </View>
  );
  if (state.status !== 'ready') return (
    <Page>{header}{state.status === 'loading' ? <SkeletonList label="Loading events" /> : <View style={{ gap: spacing.md }}><EmptyState icon="cloud-offline-outline" message="Could not load campus events. Check your connection and try again." /><ProfileButton label="Try again" onPress={() => { void campusEvents.refresh().catch(() => {}); }} /></View>}</Page>
  );
  return <EventList header={header} rows={rows} series={series.items} now={now} />;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  history: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 13, paddingHorizontal: 12, minHeight: 46 },
});
