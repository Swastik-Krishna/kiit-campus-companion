import { useEvent } from 'expo';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import type { EventMedia } from '../models/CampusRecords';
import { useTheme } from '../theme/theme';
import { eventMediaSource } from '../utils/eventEditions';
import { AppIcon } from './AppIcon';
import { ProfileButton } from './ProfileButton';
import { SkeletonBlock } from './Skeleton';

export function ExternalMediaButton({ url, label }: { url: string; label: string }) {
  const { colors, spacing, typography } = useTheme();
  const [failed, setFailed] = useState(false);
  return <View style={{ gap: spacing.xs }}>
    <ProfileButton label={label} onPress={() => {
      setFailed(false);
      if (!/^https?:\/\//i.test(url)) { setFailed(true); return; }
      void Linking.openURL(url).catch(() => setFailed(true));
    }} />
    {failed && <Text accessibilityRole="alert" style={[typography.label, { color: colors.error }]}>Could not open this file. Try again when connected.</Text>}
  </View>;
}

export function EventMediaImage({ url, caption, type = 'image', thumbnail = false }: { url: string; caption: string; type?: 'image' | 'gif'; thumbnail?: boolean }) {
  const { colors, spacing, typography } = useTheme();
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const source = eventMediaSource({ url, type });
  return <View style={{ flex: thumbnail ? 1 : undefined, gap: spacing.xs }}>
    {state === 'error' ? <View style={[styles.fallback, { backgroundColor: colors.control, gap: spacing.xs, padding: spacing.md }]}>
      <AppIcon name="image-outline" size={28} color={colors.muted} />
      <Text style={[typography.label, { color: colors.muted }]}>Image unavailable</Text>
      {!thumbnail && <ExternalMediaButton url={url} label="Open image" />}
    </View> : <View style={[styles.imageFrame, { backgroundColor: colors.control, aspectRatio: thumbnail ? 1.5 : 16 / 9 }]}>
      {state === 'loading' && <View style={StyleSheet.absoluteFill}><SkeletonBlock height={240} /></View>}
      <Image source={{ uri: source }} accessibilityLabel={caption || 'Event photo'} contentFit="cover" cachePolicy="memory-disk" style={StyleSheet.absoluteFill} onLoad={() => setState('ready')} onError={() => setState('error')} />
    </View>}
    {!thumbnail && caption && <Text style={[typography.body, { color: colors.muted }]}>{caption}</Text>}
  </View>;
}

function InlineVideo({ media }: { media: EventMedia }) {
  const { colors, spacing, typography } = useTheme();
  const player = useVideoPlayer({ uri: media.url, useCaching: Platform.OS !== 'web' });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  return <View style={{ gap: spacing.sm }}>
    <View style={[styles.imageFrame, { backgroundColor: colors.control }]}>
      <VideoView player={player} nativeControls contentFit="contain" accessibilityLabel={media.caption || 'Event video'} style={styles.video} />
    </View>
    {status === 'loading' && <Text style={[typography.label, { color: colors.muted }]}>Loading video…</Text>}
    {status === 'error' && <Text accessibilityRole="alert" style={[typography.label, { color: colors.error }]}>This video could not play inline. Open the file in your browser.</Text>}
    <ExternalMediaButton url={media.url} label="Open video link" />
  </View>;
}

function VideoMedia({ media }: { media: EventMedia }) {
  const { colors, spacing, typography } = useTheme();
  const [opened, setOpened] = useState(false);
  return <View style={{ gap: spacing.sm }}>
    {opened ? <InlineVideo media={media} /> : <View style={[styles.fallback, { backgroundColor: colors.control, padding: spacing.md, gap: spacing.sm }]}>
      <AppIcon name="play-circle-outline" size={34} color={colors.accent} />
      <ProfileButton label="Play video" onPress={() => setOpened(true)} />
      <ExternalMediaButton url={media.url} label="Open video link" />
    </View>}
    {media.caption && <Text style={[typography.body, { color: colors.muted }]}>{media.caption}</Text>}
  </View>;
}

export function EventMediaGallery({ media }: { media: readonly EventMedia[] }) {
  const { colors, spacing, typography } = useTheme();
  if (!media.length) return <Text style={[typography.body, { color: colors.muted }]}>No media added yet.</Text>;
  return <View style={{ gap: spacing.lg }}>
    {media.map((item, index) => <View key={`${item.type}:${item.url}:${index}`}>
      {item.type === 'image' || item.type === 'gif' ? <EventMediaImage url={item.url} caption={item.caption} type={item.type} /> : item.type === 'video' ? <VideoMedia media={item} /> : <View style={[styles.document, { borderColor: colors.border, backgroundColor: colors.surface, padding: spacing.md, gap: spacing.sm }]}>
        <AppIcon name="document-text-outline" size={25} color={colors.accent} />
        <View style={{ flex: 1, gap: spacing.sm }}>
          <Text style={[typography.heading, { color: colors.text }]}>{item.caption || 'Event document'}</Text>
          <ExternalMediaButton url={item.url} label="Open PDF" />
        </View>
      </View>}
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  imageFrame: { borderRadius: 16, overflow: 'hidden', aspectRatio: 16 / 9 },
  fallback: { borderRadius: 16, alignItems: 'center', justifyContent: 'center', minHeight: 100 },
  video: { width: '100%', height: '100%' },
  document: { borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'flex-start' },
});
