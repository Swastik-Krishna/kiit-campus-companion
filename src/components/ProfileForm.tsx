import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { branches, programs, semesters, years } from '../config/profileOptions';
import type { ProfileDraft, StudentProfile } from '../models/StudentProfile';
import { pickProfilePhoto } from '../services/profilePhoto';
import { useTheme } from '../theme/theme';
import { isSectionCode } from '../utils/recordValidation';
import { initialProfileDraft, profileIdentity, validateProfileDraft } from '../utils/profile';
import { AppIcon } from './AppIcon';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileButton } from './ProfileButton';
import { useProfile } from './ProfileProvider';
import { SignOutButton } from './SignOutButton';

const academicFields = [
  { key: 'program', label: 'Program', options: programs },
  { key: 'branch', label: 'Branch', options: branches },
  { key: 'year', label: 'Year', options: years },
  { key: 'semester', label: 'Semester', options: semesters },
] as const;

export function ProfileForm({ profile, onClose }: { profile?: StudentProfile; onClose?: () => void }) {
  const { user, save } = useProfile();
  const { colors, spacing, typography } = useTheme();
  const [draft, setDraft] = useState(() => initialProfileDraft(user, profile));
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [picking, setPicking] = useState(false);
  const verified = profile?.verification === 'verified';
  const errors = attempted ? validateProfileDraft(draft).errors : {};
  const identity = profileIdentity(user);

  function update(key: keyof ProfileDraft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function choosePhoto() {
    setFailure('');
    setPicking(true);
    try {
      const photo = await pickProfilePhoto();
      if (photo) update('photoURL', photo);
    } catch {
      setFailure('Could not load the selected photo. Try a different image.');
    } finally {
      setPicking(false);
    }
  }

  async function submit() {
    if (busy || picking) return;
    setAttempted(true);
    setFailure('');
    if (Object.keys(validateProfileDraft(draft).errors).length) return;
    setBusy(true);
    try {
      await save(draft);
      onClose?.();
    } catch {
      setFailure('Could not save your profile. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page width="reading" keyboardShouldPersistTaps="handled">
        <PageHeader
          title={profile ? 'Edit profile' : 'Complete your profile'}
          description={profile ? !isSectionCode(profile.section) ? 'Update your assigned section to continue.' : undefined : 'Set up your academic details for personalized campus tools.'}
          variant="panel"
        />
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.md, gap: spacing.md }]}>
          <View style={[styles.photoRow, { gap: spacing.md }]}>
            <ProfileAvatar key={draft.photoURL} name={draft.name} photoURL={draft.photoURL} />
            <ProfileButton label={picking ? 'Choosing photo…' : draft.photoURL ? 'Change photo' : 'Choose photo'} disabled={busy || picking} onPress={choosePhoto} />
          </View>
          <ProfileInput label="Name" disabled={busy || verified} value={draft.name} onChange={(value) => update('name', value)} error={errors.name} />
          <Text style={[typography.label, { color: colors.muted }]}>College email</Text>
          <Text style={[typography.body, { color: colors.text }]}>{identity.collegeEmail}</Text>
          <Text style={[typography.label, { color: colors.muted }]}>Roll number</Text>
          <Text style={[typography.body, { color: colors.text }]}>{profile?.rollNo ?? identity.rollNo}</Text>
        </View>

        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.md, gap: spacing.md }]}>
          <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Academic details</Text>
          {academicFields.map(({ key, label, options }) => (
            <ChoiceField
              key={key}
              label={label}
              value={draft[key]}
              options={options}
              disabled={busy || verified}
              error={errors[key]}
              onChange={(value) => update(key, value)}
            />
          ))}
          <ProfileInput label="Section" disabled={busy || verified} value={draft.section}
            onChange={(value) => update('section', value)} error={errors.section}
            placeholder="e.g. 12" autoCorrect={false} autoCapitalize="characters" />
          <Text style={[typography.body, { color: colors.muted }]}>{verified ? 'Academic details are verified. Request a correction from your profile if they change.' : 'Enter your assigned section number or code. Your timetable will load automatically when you save your profile.'}</Text>
        </View>

        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.md, gap: spacing.md }]}>
          <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Contact details (optional)</Text>
          <ProfileInput label="Phone" disabled={busy} value={draft.phone} inputMode="tel" onChange={(value) => update('phone', value)} error={errors.phone} />
          <ProfileInput label="Personal email" disabled={busy} value={draft.personalEmail} inputMode="email" onChange={(value) => update('personalEmail', value)} error={errors.personalEmail} />
        </View>

        {failure && <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>{failure}</Text>}
        <View style={[styles.actions, { gap: spacing.sm }]}>
          <ProfileButton label={busy ? 'Saving…' : profile ? 'Save changes' : 'Complete profile'} primary disabled={busy || picking} onPress={submit} />
          {onClose ? <ProfileButton label="Cancel" disabled={busy || picking} onPress={onClose} /> : <SignOutButton />}
        </View>
      </Page>
    </KeyboardAvoidingView>
  );
}

function ProfileInput({ label, value, onChange, error, disabled, inputMode = 'text', placeholder, autoCorrect, autoCapitalize }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  inputMode?: 'text' | 'tel' | 'email';
  disabled?: boolean;
  placeholder?: string;
  autoCorrect?: boolean;
  autoCapitalize?: 'characters';
}) {
  const { colors, spacing, typography } = useTheme();
  const errorId = 'profile-' + label.toLowerCase().replace(/ /g, '-') + '-error';
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={[typography.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        {...Platform.select({
          web: { 'aria-invalid': !!error, 'aria-describedby': error ? errorId : undefined },
          default: { accessibilityHint: error },
        })}
        value={value}
        editable={!disabled}
        onChangeText={onChange}
        inputMode={inputMode}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        autoCorrect={autoCorrect}
        autoCapitalize={autoCapitalize ?? (inputMode === 'email' ? 'none' : 'sentences')}
        style={[styles.input, typography.body, {
          backgroundColor: colors.background, borderColor: error ? colors.error : colors.inputBorder,
          color: colors.text, paddingHorizontal: spacing.sm,
        }]}
      />
      {error && <Text nativeID={errorId} accessibilityRole="alert" style={[typography.label, { color: colors.error }]}>{error}</Text>}
    </View>
  );
}

function ChoiceField({ label, value, options, error, onChange, disabled }: {
  label: string;
  value: string;
  options: readonly string[];
  disabled?: boolean;
  error?: string;
  onChange: (value: string) => void;
}) {
  const { colors, spacing, typography } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [custom, setCustom] = useState(!!value && !options.includes(value));

  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={[typography.label, { color: colors.text }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'Select ' + label}
        accessibilityState={{ expanded, disabled }}
        disabled={disabled}
        onPress={() => setExpanded((current) => !current)}
        style={[styles.choice, { borderColor: error ? colors.error : colors.inputBorder, paddingHorizontal: spacing.md, backgroundColor: colors.background }]}
      >
        <Text style={[typography.body, { color: value ? colors.text : colors.muted }]}>{custom ? 'Other' : value || 'Select ' + label}</Text>
        <AppIcon name={expanded ? 'chevron-up' : 'chevron-down'} color={colors.accent} size={17} />
      </Pressable>
      {expanded && (
        <View role="group" accessibilityLabel={label + ' options'} style={[styles.actions, { gap: spacing.sm }]}>
          {options.map((option) => (
            <ProfileButton
              key={option}
              label={option}
              disabled={disabled}
              primary={custom ? option === 'Other' : value === option}
              onPress={() => {
                setExpanded(false);
                setCustom(option === 'Other');
                onChange(option === 'Other' ? '' : option);
              }}
            />
          ))}
        </View>
      )}
      {custom && <ProfileInput label={'Other ' + label} disabled={disabled} value={value} onChange={onChange} error={error} />}
      {!custom && error && <Text accessibilityRole="alert" style={[typography.label, { color: colors.error }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  panel: { borderWidth: 1, borderRadius: 18 },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12 },
  choice: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
});
