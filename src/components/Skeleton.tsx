import { StyleSheet, View, type DimensionValue } from 'react-native';
import { useTheme } from '../theme/theme';
import { Page } from './Page';

export function SkeletonBlock({ width = '100%', height }: { width?: DimensionValue; height: number }) {
  const { colors } = useTheme();
  return <View style={{ width, height, backgroundColor: colors.skeleton, borderRadius: 8 }} />;
}

export function SkeletonList({ label, rows = 3 }: { label: string; rows?: number }) {
  const { colors, spacing } = useTheme();

  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} aria-busy style={{ gap: spacing.sm }}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border, gap: spacing.md, padding: spacing.md }]}>
          <SkeletonBlock width={44} height={44} />
          <View style={[styles.copy, { gap: spacing.sm }]}>
            <SkeletonBlock width="56%" height={16} />
            <SkeletonBlock width="83%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ScreenSkeleton({ label }: { label: string }) {
  const { colors, spacing } = useTheme();
  return (
    <Page>
      <View style={[styles.header, { backgroundColor: colors.surface, borderColor: colors.border, gap: spacing.sm, padding: spacing.lg }]}>
        <SkeletonBlock width="56%" height={32} />
        <SkeletonBlock width="38%" height={14} />
      </View>
      <SkeletonList label={label} />
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, borderWidth: 1 },
  copy: { flex: 1 },
  header: { borderRadius: 20, borderWidth: 1 },
});
