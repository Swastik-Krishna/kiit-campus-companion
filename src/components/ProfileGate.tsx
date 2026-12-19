import type { PropsWithChildren } from 'react';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isSectionCode } from '../utils/recordValidation';
import { useTheme } from '../theme/theme';
import { Page } from './Page';
import { ProfileForm } from './ProfileForm';
import { useProfile } from './ProfileProvider';
import { ScreenSkeleton } from './Skeleton';
import { SignOutButton } from './SignOutButton';

export function ProfileGate({ children }: PropsWithChildren) {
  const { state } = useProfile();
  const { colors, typography } = useTheme();
  const profile = state.status === 'ready' ? state.profile : null;
  if (profile && isSectionCode(profile.section)) return children;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {state.status === 'loading' ? <ScreenSkeleton label="Loading profile" /> : state.status === 'error' ? (
        <Page>
          <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>Could not load your profile. Sign in again to retry.</Text>
          <SignOutButton />
        </Page>
      ) : <ProfileForm profile={profile ?? undefined} />}
    </SafeAreaView>
  );
}
