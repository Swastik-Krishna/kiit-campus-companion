import { useRouter } from 'expo-router';
import { getIdTokenResult } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { CampusEvent } from '../models/CampusRecords';
import { useTheme } from '../theme/theme';
import { cloneEdition, parseCampusDateTime } from '../utils/eventEditions';
import { useCampusData } from './CampusDataProvider';
import { useProfile } from './ProfileProvider';
import { ProfileButton } from './ProfileButton';

export function CreateEditionAction({ latest }: { latest: CampusEvent }) {
  const { user } = useProfile();
  const [claim, setClaim] = useState<{ user: typeof user; admin: boolean }>();
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      const token = await getIdTokenResult(user);
      if (live) setClaim({ user, admin: token.claims.role === 'admin' });
    })().catch(() => {});
    return () => { live = false; };
  }, [user]);
  if (claim?.user !== user || !claim.admin) return null;
  return expanded ? <CreateEditionForm latest={latest} close={() => setExpanded(false)} /> : <ProfileButton primary label="Create next edition" onPress={() => setExpanded(true)} />;
}

function CreateEditionForm({ latest, close }: { latest: CampusEvent; close: () => void }) {
  const { colors, spacing, typography } = useTheme();
  const { records, campusEvents } = useCampusData();
  const { user } = useProfile();
  const router = useRouter();
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    if (busy) return;
    setError('');
    const startAt = parseCampusDateTime(start);
    const endAt = parseCampusDateTime(end);
    if (!startAt || !endAt) { setError('Enter valid start and end dates in YYYY-MM-DD HH:mm format (IST).'); return; }
    try { cloneEdition(latest, startAt, endAt, user.uid, new Date()); }
    catch { setError('Choose dates after the latest edition, with the end after the start.'); return; }
    setBusy(true);
    try {
      const edition = await records.createNextEdition(latest.seriesId, startAt, endAt);
      try { await campusEvents.refresh(); }
      catch { setError('Edition created. Refresh Events to see it.'); return; }
      close();
      router.replace({ pathname: '/events/view', params: { id: edition.id } });
    } catch { setError('Could not create the edition. Check your connection and administrator access, then try again.'); }
    finally { setBusy(false); }
  }
  return <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.md, gap: spacing.md }]}>
    <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>Create next edition</Text>
    <Text style={[typography.body, { color: colors.muted }]}>Clones the latest edition’s details and media. Enter the new dates in IST.</Text>
    {[
      { label: 'Start date and time', value: start, set: setStart },
      { label: 'End date and time', value: end, set: setEnd },
    ].map(({ label, value, set }) => <View key={label} style={{ gap: spacing.xs }}>
      <Text style={[typography.label, { color: colors.text }]}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholder="YYYY-MM-DD HH:mm" placeholderTextColor={colors.muted} editable={!busy} value={value} onChangeText={set} style={[styles.input, typography.body, { color: colors.text, borderColor: colors.inputBorder, backgroundColor: colors.background, paddingHorizontal: spacing.sm }]} />
    </View>)}
    {error && <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>{error}</Text>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}><ProfileButton label={busy ? 'Creating…' : 'Create edition'} primary disabled={busy} onPress={() => { void submit(); }} /><ProfileButton label="Cancel" disabled={busy} onPress={close} /></View>
  </View>;
}

const styles = StyleSheet.create({
  panel: { borderRadius: 18, borderWidth: 1 },
  input: { borderRadius: 12, borderWidth: 1, minHeight: 48 },
});
