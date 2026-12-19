import { Redirect } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { getAuthRedirect } from '../utils/auth';
import { useAuth } from './AuthProvider';
import { ScreenSkeleton } from './Skeleton';

export function RouteGate({ children, requireUser }: PropsWithChildren<{ requireUser: boolean }>) {
  const auth = useAuth();
  const { colors, spacing, typography } = useTheme();

  if (auth.status === 'loading') return <ScreenSkeleton label="Checking your session" />;

  if (auth.status !== 'ready') {
    return (
      <View
        role="main"
        style={[styles.status, { gap: spacing.sm, padding: spacing.lg, backgroundColor: colors.background }]}
      >
        <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>
          Could not initialize sign-in.
        </Text>
      </View>
    );
  }

  const redirect = getAuthRedirect(requireUser, auth.user !== null);
  return redirect ? <Redirect href={redirect} /> : children;
}

const styles = StyleSheet.create({
  status: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
