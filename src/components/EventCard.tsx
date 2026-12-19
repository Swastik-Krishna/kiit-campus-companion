import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import type { CampusEvent, EventSeries } from '../models/CampusRecords';
import { useTheme } from '../theme/theme';
import { editionDateBadge, editionDateLabel, editionStatus } from '../utils/eventEditions';
import { AppIcon } from './AppIcon';
import { EventReminderAction } from './EventReminderAction';
import { LinkPressable } from './LinkPressable';

export function EventCard({ event, series, now, reminders = true }: { event: CampusEvent; series?: EventSeries; now: Date; reminders?: boolean }) {
  const { colors, spacing, typography } = useTheme();
  const { day, month } = editionDateBadge(event);
  const status = editionStatus(event, now);
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.md, gap: spacing.sm }]}>
      <Link push href={{ pathname: '/events/view', params: { id: event.id } }} asChild>
        <LinkPressable accessibilityLabel={`${event.title}, ${editionDateLabel(event)}, ${event.venue}`} feedbackStyle={({ pressed }) => [styles.link, { gap: spacing.md, opacity: pressed ? 0.7 : 1 }]}>
          <View style={[styles.date, { backgroundColor: colors.accentSurface }]}>
            <Text style={[typography.title, { color: colors.accent }]}>{day}</Text>
            <Text style={[typography.label, { color: colors.accent }]}>{month.toUpperCase()}</Text>
          </View>
          <View style={styles.copy}>
            {series && series.name !== event.title && <Text style={[typography.label, { color: colors.muted }]}>{series.name} · {event.year}</Text>}
            <Text style={[typography.heading, { color: colors.text }]}>{event.title}</Text>
            <View style={styles.venue}><AppIcon name="location-outline" size={16} color={colors.muted} /><Text style={[typography.body, { flex: 1, color: colors.muted, fontSize: 13 }]}>{event.venue}</Text></View>
            <Text style={[typography.label, { color: status === 'ongoing' ? colors.accent : colors.muted }]}>{status === 'ongoing' ? 'Ongoing · ' : status === 'completed' ? 'Completed · ' : ''}{editionDateLabel(event)}</Text>
          </View>
          <AppIcon name="chevron-forward" size={17} color={colors.muted} />
        </LinkPressable>
      </Link>
      {reminders && <EventReminderAction key={event.id} event={event} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  link: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  date: { minWidth: 57, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 14, alignItems: 'center' },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  venue: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
