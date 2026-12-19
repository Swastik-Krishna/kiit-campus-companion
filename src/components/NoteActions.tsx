import { Link, type Href } from 'expo-router';
import type { ComponentPropsWithRef } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '../theme/theme';

export function NoteLink({ href, label, primary }: { href: Href; label: string; primary?: boolean }) {
  return (
    <Link href={href} asChild>
      <NoteButton accessibilityRole="link" label={label} primary={primary} />
    </Link>
  );
}

type NoteButtonProps = Omit<ComponentPropsWithRef<typeof Pressable>, 'children' | 'style'> & {
  label: string;
  primary?: boolean;
};

export function NoteButton({
  label, primary, disabled, accessibilityRole = 'button', ...pressableProps
}: NoteButtonProps) {
  const { colors, spacing, typography } = useTheme();

  return (
    <Pressable
      {...pressableProps}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.action,
        {
          backgroundColor: pressed ? colors.accentSurface : primary ? colors.accent : colors.surface,
          borderColor: primary ? colors.accent : colors.border,
          paddingHorizontal: spacing.md,
          opacity: disabled ? 0.6 : 1,
        },
      ]}
    >
      {({ pressed }) => (
        <Text style={[typography.label, { color: primary && !pressed ? colors.background : colors.accent }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 48,
  },
});
