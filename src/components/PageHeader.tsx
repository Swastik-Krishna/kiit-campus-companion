import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { useResponsiveLayout } from '../utils/useResponsiveLayout';

type PageHeaderProps = {
  title: string;
  description?: string;
  variant?: 'plain' | 'panel' | 'hero';
  action?: ReactNode;
};

export function PageHeader({ title, description, variant = 'plain', action }: PageHeaderProps) {
  const { colors, spacing, typography } = useTheme();
  const { size } = useResponsiveLayout();

  const heading = (
    <View style={[styles.copy, !!action && { flex: 1 }, { gap: spacing.xs }]}>
      <Text
        accessibilityRole="header"
        aria-level={1}
        style={[
          variant === 'hero' && size !== 'phone' ? typography.display : typography.displayCompact,
          { color: variant === 'hero' ? colors.onHero : colors.text },
        ]}
      >
        {title}
      </Text>
      {description && <Text style={[typography.body, { color: variant === 'hero' ? colors.heroSecondary : colors.muted }]}>{description}</Text>}
    </View>
  );

  if (variant === 'plain') return heading;

  const style = [
    styles.panel,
    {
      padding: variant === 'hero' && size !== 'phone' ? spacing.xl : spacing.lg,
      gap: spacing.md,
      borderColor: variant === 'hero' ? colors.hero : colors.border,
      backgroundColor: variant === 'hero' ? colors.hero : colors.surface,
    },
  ];

  return <View style={style}>{heading}{action}</View>;
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  copy: { flexShrink: 1, minWidth: 0 },
});
