import { StyleSheet, Text, View, Pressable, Platform } from 'react-native';
import { Page } from '../../src/components/Page';
import { PageHeader } from '../../src/components/PageHeader';
import { AppIcon } from '../../src/components/AppIcon';
import { ProfileAvatar } from '../../src/components/ProfileAvatar';
import { ProfileButton } from '../../src/components/ProfileButton';
import { EventAlertSettings } from '../../src/components/EventAlertProvider';
import { ProfileVerificationCard } from '../../src/components/ProfileVerificationCard';
import { ProfileForm } from '../../src/components/ProfileForm';
import { useProfile } from '../../src/components/ProfileProvider';
import { ScreenSkeleton } from '../../src/components/Skeleton';
import { SignOutButton } from '../../src/components/SignOutButton';
import { departmentName } from '../../src/config/profileOptions';
import { themePreferences, useTheme } from '../../src/theme/theme';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useAdminClaim } from '../../src/utils/useAdminClaim';

const labels = { system: 'System', light: 'Light', dark: 'Dark' } as const;

export default function ProfileScreen() {
  const { state, setAppearance, user } = useProfile();
  const admin = useAdminClaim(user);
  const router = useRouter();
  const { colors, spacing, typography, preference } = useTheme();
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState(false);

  if (state.status !== 'ready' || !state.profile) return <ScreenSkeleton label="Loading profile" />;
  const profile = state.profile;
  if (editing) return <ProfileForm profile={profile} onClose={() => setEditing(false)} />;

  const fields = [
    ['Roll number', profile.rollNo],
    ['College email', profile.collegeEmail],
    ['Personal email', profile.personalEmail],
    ['Department / School', departmentName(profile.branch)],
    ['Course', profile.program],
    ['Branch', profile.branch],
    ['Year', String(profile.year)],
    ['Semester', String(profile.semester)],
    ['Section', profile.section],
    ['Phone', profile.phone],
  ];

  return (
    <Page width="reading">
      <PageHeader title="Profile" variant="panel" action={<ProfileButton label="Edit profile" onPress={() => setEditing(true)} />} />
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.lg, gap: spacing.md }]}>
        <View style={[styles.identity, { gap: spacing.md }]}>
          <ProfileAvatar key={profile.photoURL} name={profile.name} photoURL={profile.photoURL} />
          <Text style={[typography.title, styles.name, { color: colors.text }]}>{profile.name}</Text>
        </View>
        <View style={[styles.fields, { gap: spacing.md }]}>
          {fields.map(([label, value]) => (
            <View key={label} style={styles.field}>
              <Text style={[typography.label, { color: colors.muted }]}>{label}</Text>
              <Text selectable style={[typography.body, { color: colors.text }]}>{value || '—'}</Text>
            </View>
          ))}
        </View>
      </View>

      <ProfileVerificationCard profile={profile} />
      <EventAlertSettings />
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.lg, gap: spacing.md }]}>
        <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Appearance</Text>
        <View role="group" accessibilityLabel="Color theme" style={{ gap: spacing.sm }}>
          {themePreferences.map((option) => {
            const selected = option === preference;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityLabel={labels[option]}
                {...Platform.select({
                  web: { 'aria-pressed': selected },
                  default: { accessibilityState: { selected } },
                })}
                onPress={() => {
                  setError(false);
                  void setAppearance(option).catch(() => setError(true));
                }}
                style={({ pressed }) => [styles.choice, {
                  borderColor: selected ? colors.accent : colors.border,
                  backgroundColor: selected || pressed ? colors.accentSurface : colors.surface,
                  paddingHorizontal: spacing.md,
                }]}
              >
                <Text style={[typography.body, { color: colors.text }]}>{labels[option]}</Text>
                {selected && <AppIcon name="checkmark-circle" color={colors.accent} size={20} />}
              </Pressable>
            );
          })}
        </View>
        {error && <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>Could not save your theme preference.</Text>}
      </View>
      {admin === 'allowed' && <ProfileButton label="Open admin panel" onPress={() => router.push('/admin')} />}
      <SignOutButton />
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20 },
  identity: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1 },
  fields: { flexDirection: 'row', flexWrap: 'wrap' },
  field: { flexBasis: '45%', flexGrow: 1, minWidth: 120 },
  choice: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 12, borderWidth: 1 },
});
