import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '../theme/theme';

export function ProfileButton({ label, onPress, primary, disabled }: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  const { colors, spacing, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={({ pressed }) => [styles.button, {
        backgroundColor: pressed ? colors.control : primary ? colors.accent : colors.surface,
        borderColor: primary ? colors.accent : colors.border,
        paddingHorizontal: spacing.md,
        opacity: disabled ? 0.6 : 1,
      }]}
    >
      {({ pressed }) => <Text style={[typography.label, { color: primary && !pressed ? colors.background : colors.accent }]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: 'flex-start', minHeight: 48, borderRadius: 12, borderWidth: 1, justifyContent: 'center' },
});
