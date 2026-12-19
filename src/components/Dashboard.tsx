import { Link } from 'expo-router';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTheme } from '../theme/theme';
import { currentAndNext, durationLabel, eventSummary, gradeSummary, recentPaper } from '../utils/schedule';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { useDeviceTime } from '../utils/useDeviceTime';
import { useCampusData } from './CampusDataProvider';
import { useProfile } from './ProfileProvider';
import { EventAnnouncementBanner } from './EventAnnouncementBanner';
import { InfoTile } from './InfoTile';
import { LinkPressable } from './LinkPressable';
import { Page } from './Page';
import { ProfileAvatar } from './ProfileAvatar';
import { SkeletonBlock, SkeletonList } from './Skeleton';
import { AppIcon } from './AppIcon';

const dateLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
const eventTime = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const eventDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

export function Dashboard() {
  const { colors, spacing, typography } = useTheme();
  const { width } = useWindowDimensions();
  const { timetable, campusEvents, recent, semesters } = useCampusData();
  const { state, user } = useProfile();
  const profile = state.status === 'ready' ? state.profile : null;
  const name = profile?.name ?? user.displayName ?? 'Student';
  const now = useDeviceTime();
  const classes = useCampusRecordCollection(timetable);
  const events = useCampusRecordCollection(campusEvents);
  const activity = useCampusRecordCollection(recent);
  const results = useCampusRecordCollection(semesters);
  const { today, current, next, minutesLeft, minutesToNext } = currentAndNext(classes.items, now);
  const { today: todayEvent, next: upcoming } = eventSummary(events.items, now);
  const paper = recentPaper(activity.items);
  const { cgpa, latestSgpa } = gradeSummary(results.items);
  const hero = current ?? next;
  const missing = classes.status === 'ready' && classes.items.length === 0;
  const classLine = classes.status === 'unavailable' ? 'Timetable unavailable' : missing ? 'Timetable not available' : current ? `Now: ${current.subjectName}` : next ? `Next: ${next.subjectName}` : 'No more classes today';
  const eventLine = events.status === 'unavailable' ? 'Events unavailable' : todayEvent ? `Today: ${todayEvent.title}` : 'No event today';
  const eventSub = upcoming ? upcoming.id === todayEvent?.id ? `Next at ${eventTime.format(new Date(upcoming.startAt))} · ${upcoming.venue}` : `Next: ${upcoming.title} · ${eventDate.format(new Date(upcoming.startAt))}` : events.status === 'ready' ? 'No upcoming event' : undefined;
  const anyCached = [classes, events, activity, results].some((resource) => resource.status === 'ready' && resource.cached);
  const split = width >= 1240;

  return (
    <Page>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={[typography.label, { color: colors.muted }]}>KIIT Companion · {dateLabel.format(now)}</Text>
          <Text accessibilityRole="header" aria-level={1} style={[typography.displayCompact, { color: colors.text }]}>Hi, {name.trim().split(/\s+/)[0] || 'Student'}</Text>
        </View>
        <Link href="/profile" asChild>
          <LinkPressable accessibilityLabel="Open Profile" feedbackStyle={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <ProfileAvatar name={name} photoURL={profile?.photoURL ?? ''} size={48} />
          </LinkPressable>
        </Link>
      </View>

      <EventAnnouncementBanner />
      {classes.status === 'loading' ? (
        <View accessibilityRole="progressbar" accessibilityLabel="Loading next class" style={{ gap: spacing.sm }}>
          <SkeletonBlock height={146} />
        </View>
      ) : (
        <View style={[styles.hero, { backgroundColor: colors.hero, padding: spacing.lg, gap: spacing.md }]}>
          <View style={[styles.heroTop, { gap: spacing.sm }]}>
            <View style={[styles.chip, { backgroundColor: colors.heroControl }] }>
              <Text style={[typography.label, { color: colors.hero }]}>{current ? `Now · ends in ${durationLabel(minutesLeft)}` : next ? `Next class · in ${durationLabel(minutesToNext)}` : 'Classes'}</Text>
            </View>
            {hero && <Text style={[typography.label, { color: colors.heroSecondary }]}>{hero.startTime} – {hero.endTime}</Text>}
          </View>
          <View style={{ gap: spacing.xs }}>
            <Text style={[typography.title, { color: colors.onHero }]}>{hero ? hero.subjectName : classLine}</Text>
            <Text style={[typography.body, { color: colors.heroSecondary }]}>{hero ? `Room ${hero.room} · ${hero.faculty}` : classes.status === 'unavailable' ? 'Connect to load your section’s schedule.' : missing ? 'Open Classes to request your section’s timetable.' : 'You’re free for the rest of the day.'}</Text>
          </View>
        </View>
      )}

      {anyCached && <Text style={[typography.label, { color: colors.muted }]}>Showing last saved data.</Text>}
      <View style={[styles.sections, { flexDirection: split ? 'row' : 'column', gap: spacing.lg }]}>
        <View style={{ flex: split ? 1 : undefined, gap: spacing.sm }}>
          <View style={styles.headingRow}>
            <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Today</Text>
            <Link href="/timetable" asChild>
              <LinkPressable accessibilityLabel="View week" feedbackStyle={({ pressed }) => [styles.weekLink, { opacity: pressed ? 0.65 : 1 }]}>
                <Text style={[typography.label, { color: colors.accent }]}>View week</Text><AppIcon name="chevron-forward" color={colors.accent} size={16} />
              </LinkPressable>
            </Link>
          </View>
          {classes.status === 'loading' ? <SkeletonList label="Loading today's classes" /> : (
            <View style={[styles.todayList, { backgroundColor: colors.surface, borderColor: colors.border, paddingHorizontal: spacing.md }]}>
              {today.length ? today.map((slot, index) => (
                <View key={slot.id} style={[styles.scheduleRow, { borderBottomWidth: index < today.length - 1 ? 1 : 0, borderColor: colors.border, gap: spacing.md, paddingVertical: spacing.md }]}>
                  <Text style={[typography.label, { color: colors.muted, width: 48 }]}>{slot.startTime}</Text>
                  <View style={{ flex: 1, gap: spacing.xs }}>
                    <Text style={[typography.heading, { color: colors.text }]}>{slot.subjectName}</Text>
                    <Text style={[typography.label, { color: colors.muted }]}>{slot.room}</Text>
                  </View>
                  {current?.id === slot.id && <Text style={[typography.label, { color: colors.accent }]}>Now</Text>}
                  {!current && next?.id === slot.id && <Text style={[typography.label, { color: colors.accent }]}>Next</Text>}
                </View>
              )) : <Text style={[typography.body, { color: colors.muted, paddingVertical: spacing.lg }]}>{classes.status === 'unavailable' ? 'Could not load today’s schedule.' : missing ? 'No timetable has been added yet.' : 'No classes today.'}</Text>}
            </View>
          )}
        </View>
        <View style={{ flex: split ? 1 : undefined, gap: spacing.sm }}>
          <View style={styles.headingRow}>
            <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>At a glance</Text>
          </View>
          <View style={[styles.tiles, { gap: spacing.sm }]}>
            <InfoTile href="/timetable" title="Classes" icon="calendar-outline" tint={{ surface: colors.accentSurface, ink: colors.accent }} loading={classes.status === 'loading'} line={classLine} sub={hero ? `${hero.startTime} – ${hero.endTime} · ${hero.room}` : undefined} />
            <InfoTile href="/events" title="Events" icon="ticket-outline" tint={{ surface: colors.eventSurface, ink: colors.eventInk }} loading={events.status === 'loading'} line={eventLine} sub={eventSub} />
            <InfoTile href="/pyqs" title="PYQs" icon="book-outline" tint={{ surface: colors.paperSurface, ink: colors.paperInk }} loading={activity.status === 'loading'} line={activity.status === 'unavailable' ? 'Recent papers unavailable' : paper?.title ?? 'No papers viewed yet'} sub={paper ? 'Recently viewed' : undefined} />
            <InfoTile href="/cgpa" title="CGPA" icon="calculator-outline" tint={{ surface: colors.gradeSurface, ink: colors.gradeInk }} loading={results.status === 'loading'} line={results.status === 'unavailable' ? 'Grades unavailable' : cgpa === undefined ? 'No saved grades' : `CGPA ${cgpa.toFixed(2)}`} sub={latestSgpa === undefined ? undefined : `Latest SGPA ${latestSgpa.toFixed(2)}`} />
          </View>
        </View>
      </View>
      <Text style={[typography.label, { color: colors.muted }]}>Unofficial student project</Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  hero: { borderRadius: 24 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  chip: { borderRadius: 24, paddingHorizontal: 12, paddingVertical: 5 },
  sections: { alignItems: 'stretch' },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  weekLink: { flexDirection: 'row', minHeight: 44, alignItems: 'center', gap: 3 },
  todayList: { borderRadius: 20, borderWidth: 1 },
  scheduleRow: { flexDirection: 'row', alignItems: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap' },
});
