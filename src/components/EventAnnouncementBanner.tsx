import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StorageService } from '../services/StorageService';
import { useTheme } from '../theme/theme';
import { editionStatus } from '../utils/eventEditions';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { LinkPressable } from './LinkPressable';
import { ProfileButton } from './ProfileButton';

export function EventAnnouncementBanner() {
  const { colors, spacing, typography } = useTheme();
  const { announcements, campusEvents, userKey } = useCampusData();
  const notices = useCampusRecordCollection(announcements);
  const events = useCampusRecordCollection(campusEvents);
  const key = userKey + ':announcement-dismissed';
  const [dismissed, setDismissed] = useState<string[] | null>(null);
  useEffect(() => {
    let active = true;
    void StorageService.read(key).then((value) => {
      if (active) setDismissed(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []);
    }).catch(() => { if (active) setDismissed([]); });
    return () => { active = false; };
  }, [key]);
  if (!dismissed || notices.status !== 'ready' || events.status !== 'ready') return null;
  const active = new Set(events.items.filter((event) => editionStatus(event, new Date()) !== 'completed').map((event) => event.id));
  const latest = [...notices.items].filter((item) => active.has(item.eventId) && !dismissed.includes(item.eventId))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))[0];
  if (!latest) return null;
  return <View style={[styles.banner, { backgroundColor: colors.accentSurface, borderColor: colors.border, padding: spacing.md, gap: spacing.sm }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <AppIcon name="notifications-outline" size={20} color={colors.accent} />
      <Text style={[typography.label, { color: colors.accent }]}>New campus event</Text>
    </View>
    <Link push href={{ pathname: '/events/view', params: { id: latest.eventId } }} asChild>
      <LinkPressable accessibilityLabel={'View new event ' + latest.title} feedbackStyle={({ pressed }) => ({ opacity: pressed ? .7 : 1 })}>
        <Text style={[typography.heading, { color: colors.text }]}>{latest.title}</Text>
        <Text style={[typography.body, { color: colors.muted }]}>{latest.venue}</Text>
      </LinkPressable>
    </Link>
    <ProfileButton label="Dismiss" onPress={() => {
      const next = [...dismissed, latest.eventId];
      setDismissed(next);
      void StorageService.write(key, next).catch(() => {});
    }} />
  </View>;
}
const styles = StyleSheet.create({ banner: { borderRadius: 16, borderWidth: 1 } });
