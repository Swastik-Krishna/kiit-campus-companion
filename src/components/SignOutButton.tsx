import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthService } from '../services/AuthService';
import { useTheme } from '../theme/theme';

export function SignOutButton() {
  const { colors, spacing, typography } = useTheme();
  const pending = useRef(false);
  const [signingOut, setSigningOut] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    if (pending.current) return;
    pending.current = true;
    setSigningOut(true);
    setFailed(false);
    try {
      await AuthService.logout();
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setSigningOut(false);
    }
  }

  return (
    <View style={{ gap: spacing.xs }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: signingOut, busy: signingOut }}
        disabled={signingOut}
        onPress={signOut}
        style={({ pressed }) => [
          styles.button,
          {
            borderColor: colors.border,
            backgroundColor: pressed ? colors.accentSurface : colors.surface,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <Text style={[typography.label, { color: colors.accent }]}>{signingOut ? 'Signing out…' : 'Sign out'}</Text>
      </Pressable>
      {failed && (
        <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>
          Could not sign out. Try again.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
  },
});
