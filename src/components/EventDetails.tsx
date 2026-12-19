import { Link, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CampusEvent } from '../models/CampusRecords';
import { useTheme } from '../theme/theme';
import { editionDateLabel, editionStatus, latestEdition, previousEditions } from '../utils/eventEditions';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { useDeviceTime } from '../utils/useDeviceTime';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { CreateEditionAction } from './CreateEditionForm';
import { EventMediaGallery, EventMediaImage } from './EventMediaGallery';
import { EventReminderAction } from './EventReminderAction';
import { LinkPressable } from './LinkPressable';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ReminderNotice } from './ReminderAction';
import { SkeletonList } from './Skeleton';

export function EventDetails({ id }: { id?: string }) {
  const { colors, spacing, typography } = useTheme();
  const router = useRouter();
  const { campusEvents, eventSeries, activity } = useCampusData();
  const events = useCampusRecordCollection(campusEvents);
  const series = useCampusRecordCollection(eventSeries);
  const now = useDeviceTime();
  const event = events.items.find((item) => item.id === id);
  const eventId = event?.id;
  const eventTitle = event?.title;
  useEffect(() => {
    if (eventId && eventTitle) void activity.recordRecent({ kind: 'event', id: eventId, title: eventTitle, viewedAt: new Date().toISOString() }).catch(() => {});
  }, [activity, eventId, eventTitle]);
  const family = event && series.items.find((item) => item.id === event.seriesId);
  const previous = event ? previousEditions(events.items, event) : [];
  const latest = event && latestEdition(events.items, event.seriesId);
  return (
    <Page width="reading">
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/events');
      }} style={({ pressed }) => [styles.back, { opacity: pressed ? 0.7 : 1, gap: spacing.sm }]}>
        <AppIcon name="arrow-back-outline" size={20} color={colors.accent} /><Text style={[typography.label, { color: colors.accent }]}>Back</Text>
      </Pressable>
      {events.status === 'loading' ? <SkeletonList label="Loading event details" /> : !event ? <PageHeader title={events.status === 'unavailable' ? 'Event unavailable' : 'Event not found'} description={events.status === 'unavailable' ? 'Connect to load event details.' : 'This edition may have been removed.'} /> : <>
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.lg, gap: spacing.md }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Text style={[typography.label, { color: colors.accent }]}>{family?.name ?? 'Campus event'} · {event.year}</Text>
              <Text accessibilityRole="header" aria-level={1} style={[typography.displayCompact, { color: colors.text }]}>{event.title}</Text>
              <Text style={[typography.label, { color: colors.muted }]}>{editionStatus(event, now) === 'ongoing' ? 'Ongoing' : editionStatus(event, now) === 'completed' ? 'Completed' : 'Upcoming'}</Text>
            </View>
            <EventReminderAction event={event} />
          </View>
          <View style={{ gap: spacing.sm }}>
            <View style={styles.detail}><AppIcon name="calendar-outline" size={20} color={colors.accent} /><Text style={[typography.body, { color: colors.text, flex: 1 }]}>{editionDateLabel(event)}</Text></View>
            <View style={styles.detail}><AppIcon name="location-outline" size={20} color={colors.accent} /><Text style={[typography.body, { color: colors.text, flex: 1 }]}>{event.venue}</Text></View>
          </View>
          <ReminderNotice />
          {event.allDay && <Text style={[typography.label, { color: colors.muted }]}>Exact event time is unavailable for this edition.</Text>}
          <Text style={[typography.body, { color: colors.text }]}>{event.description || 'No description added.'}</Text>
        </View>
        {family?.coverImage && !event.media.some((item) => item.url === family.coverImage) && <EventMediaImage key={family.coverImage} url={family.coverImage} caption={family.name + ' cover'} />}
        <View style={{ gap: spacing.md }}>
          <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Media gallery</Text>
          <EventMediaGallery media={event.media} />
        </View>
        <View style={{ gap: spacing.md }}>
          <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Previous years</Text>
          {previous.length ? previous.map((edition) => <PreviousEdition key={edition.id} event={edition} />) : <Text style={[typography.body, { color: colors.muted }]}>No previous editions added yet.</Text>}
        </View>
        {family && latest && <CreateEditionAction key={latest.id} latest={latest} />}
      </>}
    </Page>
  );
}

function PreviousEdition({ event }: { event: CampusEvent }) {
  const { colors, spacing, typography } = useTheme();
  const photos = event.media.filter((item) => item.type === 'image' || item.type === 'gif').slice(0, 2);
  return <View style={[styles.panel, { padding: spacing.md, gap: spacing.md, backgroundColor: colors.surface, borderColor: colors.border }]}>
    <Link push href={{ pathname: '/events/view', params: { id: event.id } }} asChild>
      <LinkPressable accessibilityLabel={`View ${event.title}, ${event.year}`} feedbackStyle={({ pressed }) => [styles.detail, { opacity: pressed ? 0.7 : 1 }]}>
        <View style={{ flex: 1, gap: spacing.xs }}><Text style={[typography.label, { color: colors.accent }]}>{event.year}</Text><Text style={[typography.heading, { color: colors.text }]}>{event.title}</Text><Text style={[typography.label, { color: colors.muted }]}>{editionDateLabel(event)}</Text></View><AppIcon name="chevron-forward" size={21} color={colors.accent} />
      </LinkPressable>
    </Link>
    {photos.length ? <View style={{ flexDirection: 'row', gap: spacing.sm }}>{photos.map((photo, index) => <EventMediaImage key={photo.url + index} url={photo.url} caption={photo.caption} type={photo.type === 'gif' ? 'gif' : 'image'} thumbnail />)}</View> : <Text style={[typography.label, { color: colors.muted }]}>No photos added.</Text>}
  </View>;
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 44, alignSelf: 'flex-start' },
  panel: { borderRadius: 20, borderWidth: 1 },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
