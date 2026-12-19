import type { ComponentProps } from 'react';
import { Link, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';
import { SkeletonBlock } from './Skeleton';
import { LinkPressable } from './LinkPressable';

type Props = {
  title: string;
  icon: ComponentProps<typeof AppIcon>['name'];
  tint: { surface: string; ink: string };
  line: string;
  sub?: string;
  loading?: boolean;
  href?: Href;
};

export function InfoTile({ title, icon, tint, line, sub, loading, href }: Props) {
  const { colors, spacing, typography } = useTheme();
  const tileStyle = [styles.tile, { padding: spacing.md, gap: spacing.sm, backgroundColor: colors.surface, borderColor: colors.border }];
  const content = (
    <>
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: tint.surface }]}><AppIcon name={icon} size={21} color={tint.ink} /></View>
        <Text style={[typography.label, { color: colors.muted, flexShrink: 1 }]}>{title}</Text>
      </View>
      {loading ? (
        <View accessibilityRole="progressbar" accessibilityLabel={`Loading ${title}`} style={{ gap: spacing.sm }}>
          <SkeletonBlock height={17} width="85%" /><SkeletonBlock height={12} width="65%" />
        </View>
      ) : (
        <View style={{ gap: spacing.xs }}>
          <Text style={[typography.heading, { color: colors.text }]}>{line}</Text>
          {sub && <Text style={[typography.body, { color: colors.muted, fontSize: 13, lineHeight: 19 }]}>{sub}</Text>}
        </View>
      )}
    </>
  );
  if (!href) return <View style={tileStyle}>{content}</View>;
  return (
    <Link href={href} asChild>
      <LinkPressable accessibilityLabel={`${title}. ${loading ? 'Loading' : line}${sub ? `. ${sub}` : ''}`} feedbackStyle={({ pressed }) => [tileStyle, pressed && { backgroundColor: colors.control }]}>
        {content}
      </LinkPressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  tile: { flexBasis: '46%', flexGrow: 1, minWidth: 0, minHeight: 140, borderRadius: 18, borderWidth: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { height: 38, width: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
