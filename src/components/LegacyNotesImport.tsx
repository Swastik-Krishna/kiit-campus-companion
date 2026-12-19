import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { useLegacyNotes } from '../utils/useNotesResource';
import { useCampusData } from './CampusDataProvider';
import { NoteButton } from './NoteActions';

export function LegacyNotesImport() {
  const { notes } = useCampusData();
  const legacy = useLegacyNotes();
  const { colors, spacing, typography } = useTheme();
  const [confirm, setConfirm] = useState(false);
  const [moving, setMoving] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);

  if (legacy.status !== 'ready' || !legacy.value) return null;

  async function move() {
    if (busy.current) return;
    busy.current = true;
    setMoving(true);
    setFailed(false);
    try {
      await notes.importLegacyNotes();
      setConfirm(false);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setMoving(false);
    }
  }

  return (
    <View style={[styles.panel, { gap: spacing.sm, padding: spacing.md, borderColor: colors.border, backgroundColor: colors.surface }]}>
      <Text style={[typography.heading, { color: colors.text }]}>Notes from this device</Text>
      <Text style={[typography.body, { color: colors.muted }]}>
        {confirm
          ? 'Confirm that these older notes belong to you. They will move to your account and sync when you’re online.'
          : 'This installation contains notes saved before account sync.'}
      </Text>
      {failed && <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>Some notes could not be moved. Try again.</Text>}
      {confirm ? (
        <View style={[styles.actions, { gap: spacing.sm }]}>
          <NoteButton label={moving ? 'Moving…' : 'Confirm move'} onPress={move} disabled={moving} primary />
          <NoteButton label="Cancel" onPress={() => setConfirm(false)} disabled={moving} />
        </View>
      ) : (
        <NoteButton label="Move to my account" onPress={() => setConfirm(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
});
