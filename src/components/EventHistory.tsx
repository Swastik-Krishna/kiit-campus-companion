import { Link } from 'expo-router';
import { Text, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { completedHistory } from '../utils/eventEditions';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { useDeviceTime } from '../utils/useDeviceTime';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { EmptyState } from './EmptyState';
import { EventList, type EventListRow } from './EventList';
import { LinkPressable } from './LinkPressable';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ProfileButton } from './ProfileButton';
import { SkeletonList } from './Skeleton';

export function EventHistory() {
  const { colors, spacing, typography } = useTheme();
  const { campusEvents, eventSeries } = useCampusData();
  const events = useCampusRecordCollection(campusEvents);
  const series = useCampusRecordCollection(eventSeries);
  const now = useDeviceTime();
  const groups = completedHistory(events.items, series.items, now);
  const rows: EventListRow[] = groups.flatMap((group) => [
    { kind: 'heading', key: `series:${group.id}`, title: group.name, major: true },
    ...group.years.flatMap(({ year, editions }) => [
      { kind: 'heading' as const, key: `year:${group.id}:${year}`, title: String(year) },
      ...editions.map((event) => ({ kind: 'event' as const, key: `event:${event.id}`, event })),
    ]),
  ]);
  if (!rows.length) rows.push({ kind: 'empty', key: 'empty-history', message: 'No completed editions yet.' });
  const header = <View style={{ gap: spacing.md }}>
    <Link href="/events" asChild><LinkPressable accessibilityLabel="Back to Events" feedbackStyle={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: spacing.sm, opacity: pressed ? 0.7 : 1 })}><AppIcon name="arrow-back-outline" size={20} color={colors.accent} /><Text style={[typography.label, { color: colors.accent }]}>Events</Text></LinkPressable></Link>
    <PageHeader title="Event history" description="Completed editions organized by series and year." />
  </View>;
  if (events.status !== 'ready') return <Page>{header}{events.status === 'loading' || series.status === 'loading' ? <SkeletonList label="Loading event history" /> : <View style={{ gap: spacing.md }}><EmptyState icon="cloud-offline-outline" message="Could not load event history." /><ProfileButton label="Try again" onPress={() => { void campusEvents.refresh().catch(() => {}); }} /></View>}</Page>;
  return <EventList header={header} rows={rows} series={series.items} now={now} reminders={false} />;
}
