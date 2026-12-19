import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { StudentProfile } from '../models/StudentProfile';
import type { AcademicRecord } from '../models/AcademicProfile';
import { academicRecord, isAcademicRecord } from '../utils/academicProfile';
import { useTheme } from '../theme/theme';
import { useProfile } from './ProfileProvider';
import { ProfileButton } from './ProfileButton';

const fields = [
  ['name', 'Name'], ['program', 'Program'], ['branch', 'Branch'], ['year', 'Year'],
  ['semester', 'Semester'], ['section', 'Section'],
] as const;

function draftOf(profile: StudentProfile) {
  return { ...academicRecord(profile), year: String(profile.year), semester: String(profile.semester) };
}

export function ProfileVerificationCard({ profile }: { profile: StudentProfile }) {
  const { colors, typography, spacing } = useTheme();
  const { requests } = useProfile();
  const [saved, setSaved] = useState<Awaited<ReturnType<typeof requests.load>>>();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => draftOf(profile));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const verified = profile.verification === 'verified';
  useEffect(() => {
    let active = true;
    function refresh() { void requests.load().then((value) => { if (active) setSaved(value); }).catch(() => {}); }
    refresh();
    const unsubscribe = requests.subscribe(refresh);
    void requests.sync().catch(() => {});
    return () => { active = false; unsubscribe(); };
  }, [requests]);
  const current = saved?.pending ?? saved?.current;

  async function submit() {
    if (busy) return;
    const academic: AcademicRecord = { ...draft, year: Number(draft.year), semester: Number(draft.semester) };
    if (!isAcademicRecord(academic) || !reason.trim()) { setError('Enter valid academic details and a reason.'); return; }
    setBusy(true); setError('');
    try { await requests.submit(academic, reason); setEditing(false); }
    catch { setError('Could not save your request. Try again.'); }
    finally { setBusy(false); }
  }

  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.lg, gap: spacing.md }]}>
    <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>Academic verification</Text>
    <Text style={[typography.heading, { color: verified ? colors.paperInk : colors.accent }]}>{verified ? 'Verified profile' : 'Unverified profile'}</Text>
    <Text style={[typography.body, { color: colors.muted }]}>{verified ? 'Your academic details match the administrator’s student directory.' : 'Your academic details are self-entered until an administrator verifies them.'}</Text>
    {current && <Text accessibilityLiveRegion="polite" style={[typography.label, { color: colors.accent }]}>{saved?.pending ? 'Request saved on this device, waiting to sync.' : current.status === 'pending' ? 'Request is awaiting review.' : current.status === 'approved' ? 'Your request was approved.' : 'Your request was declined. You may submit a corrected request.'}</Text>}
    {editing ? <>
      <Text style={[typography.heading, { color: colors.text }]}>Requested details</Text>
      {fields.map(([key, label]) => <View key={key} style={{ gap: spacing.xs }}>
        <Text style={[typography.label, { color: colors.text }]}>{label}</Text>
        <TextInput accessibilityLabel={'Requested ' + label} value={draft[key]} onChangeText={(value) => setDraft((previous) => ({ ...previous, [key]: value }))}
          editable={!busy} style={[styles.input, typography.body, { color: colors.text, borderColor: colors.inputBorder, backgroundColor: colors.background, paddingHorizontal: spacing.sm }]} />
      </View>)}
      <Text style={[typography.label, { color: colors.text }]}>Reason for request</Text>
      <TextInput accessibilityLabel="Reason for request" value={reason} onChangeText={setReason} editable={!busy} multiline
        style={[styles.input, typography.body, { color: colors.text, borderColor: colors.inputBorder, backgroundColor: colors.background, padding: spacing.sm }]} />
      {error && <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>{error}</Text>}
      <ProfileButton primary label={busy ? 'Saving…' : 'Submit request'} disabled={busy} onPress={() => { void submit(); }} />
      <ProfileButton label="Cancel" disabled={busy} onPress={() => setEditing(false)} />
    </> : <ProfileButton label={current?.status === 'pending' ? 'Update request' : verified ? 'Request correction' : 'Request verification'} onPress={() => {
      setDraft(current?.status === 'pending' ? { ...current.academic, year: String(current.academic.year), semester: String(current.academic.semester) } : draftOf(profile));
      setReason(current?.status === 'pending' ? current.reason : ''); setError(''); setEditing(true);
    }} />}
  </View>;
}
const styles = StyleSheet.create({ card: { borderWidth: 1, borderRadius: 20 }, input: { minHeight: 48, borderWidth: 1, borderRadius: 12 } });
