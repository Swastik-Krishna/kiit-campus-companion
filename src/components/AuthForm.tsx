import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthService } from '../services/AuthService';
import { useTheme } from '../theme/theme';
import { describeAuthError } from '../utils/auth';
import { AppIcon } from './AppIcon';
import { Page } from './Page';
import { PageHeader } from './PageHeader';

export function AuthForm() {
  const { colors, spacing, typography } = useTheme();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const configured = AuthService.isConfigured;

  async function signIn() {
    if (busy || !configured) return;
    setBusy(true);
    setFailure('');
    try {
      await AuthService.loginWithGoogle();
    } catch (error) {
      setFailure(describeAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <Page width="reading">
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.lg, gap: spacing.lg }]}>
          <PageHeader title="KIIT Companion" description="Unofficial student project" variant="hero" />
          <Text style={[typography.body, { color: colors.muted }]}>
            Sign in with your verified @kiit.ac.in Google account to access campus tools.
          </Text>
          {!configured && (
            <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>
              Google sign-in needs Firebase project configuration. Follow the setup guide to configure this app.
            </Text>
          )}
          {failure && <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>{failure}</Text>}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in with Google"
            accessibilityState={{ disabled: !configured || busy, busy }}
            disabled={!configured || busy}
            onPress={signIn}
            style={({ pressed }) => [styles.button, {
              borderColor: colors.border,
              backgroundColor: pressed ? colors.control : colors.surface,
              opacity: !configured || busy ? 0.6 : 1,
              gap: spacing.sm,
            }]}
          >
            <AppIcon name="logo-google" size={20} color={colors.accent} />
            <Text style={[typography.label, { color: colors.text }]}>{busy ? 'Signing in…' : 'Sign in with Google'}</Text>
          </Pressable>
        </View>
      </Page>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { alignSelf: 'center', width: '100%', maxWidth: 520, borderWidth: 1, borderRadius: 20 },
  button: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 12 },
});
