import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';

export function EmptyState({ message, icon }: {
  message: string;
  icon: ComponentProps<typeof AppIcon>['name'];
}) {
  const { colors, spacing, typography } = useTheme();

  return (
    <View style={[
      styles.container,
      { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.md, gap: spacing.sm },
    ]}>
      <AppIcon name={icon} color={colors.accent} size={22} />
      <Text
        accessibilityLiveRegion="polite"
        aria-live="polite"
        style={[styles.message, typography.body, { color: colors.muted }]}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16 },
  message: { flex: 1 },
});
