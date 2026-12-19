import { FlashList } from '@shopify/flash-list';
import { StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import type { CampusEvent, EventSeries } from '../models/CampusRecords';
import { useTheme } from '../theme/theme';
import { useResponsiveLayout } from '../utils/useResponsiveLayout';
import { EmptyState } from './EmptyState';
import { EventCard } from './EventCard';

export type EventListRow =
  | { kind: 'heading'; key: string; title: string; major?: boolean }
  | { kind: 'empty'; key: string; message: string }
  | { kind: 'event'; key: string; event: CampusEvent };

export function EventList({ rows, series, now, header, reminders = true }: { rows: EventListRow[]; series: readonly EventSeries[]; now: Date; header: ReactNode; reminders?: boolean }) {
  const { colors, typography, spacing } = useTheme();
  const { size } = useResponsiveLayout();
  const gutter = { phone: spacing.md, tablet: spacing.lg, desktop: spacing.xxl }[size];
  return (
    <View style={styles.list}>
      <FlashList
        data={rows}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.kind}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: Math.max(gutter, spacing.lg), paddingBottom: spacing.xl }}
        ListHeaderComponent={<View style={{ marginBottom: spacing.md }}>{header}</View>}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderItem={({ item }) => item.kind === 'event'
          ? <EventCard event={item.event} series={series.find((entry) => entry.id === item.event.seriesId)} now={now} reminders={reminders} />
          : item.kind === 'empty'
            ? <EmptyState icon="ticket-outline" message={item.message} />
            : <Text accessibilityRole="header" aria-level={item.major ? 2 : 3} style={[item.major ? typography.title : typography.heading, { color: colors.text, paddingTop: spacing.sm, paddingBottom: spacing.xs }]}>{item.title}</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { width: '100%', maxWidth: 1060, alignSelf: 'center', flex: 1 },
});
