import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Note } from '../models/Note';
import { useTheme } from '../theme/theme';
import { useCampusData } from './CampusDataProvider';
import { NoteButton, NoteLink } from './NoteActions';
import { Page } from './Page';
import { PageHeader } from './PageHeader';

export function NoteDetails({ note }: { note: Note }) {
  const { colors, spacing, typography } = useTheme();
  const router = useRouter();
  const { notes } = useCampusData();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState(false);
  const deleteInProgress = useRef(false);

  async function remove() {
    if (deleteInProgress.current) return;
    deleteInProgress.current = true;
    setDeleting(true);
    setFailure(false);
    try {
      await notes.remove(note.id);
      router.dismissTo('/notes');
    } catch {
      setFailure(true);
    } finally {
      deleteInProgress.current = false;
      setDeleting(false);
    }
  }

  return (
    <Page width="reading">
      <NoteLink href="/notes" label="Back to Notes" />
      <View style={{ gap: spacing.xs }}>
        <PageHeader variant="panel" title={note.title} description={note.subject} />
        <Text style={[typography.label, { color: colors.muted }]}>
          Created {new Date(note.createdAt).toLocaleDateString()}
        </Text>
      </View>
      <Text
        selectable
        style={[
          styles.content,
          typography.body,
          { padding: spacing.lg, color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
        ]}
      >
        {note.content}
      </Text>

      {confirmDelete ? (
        <View style={{ gap: spacing.sm }}>
          <Text accessibilityRole="alert" style={[typography.body, { color: colors.text }]}>
            Delete this note? This permanently removes it from your device.
          </Text>
          {failure && (
            <Text accessibilityRole="alert" style={[typography.body, { color: colors.text }]}>
              Could not delete the note. Try again.
            </Text>
          )}
          <View style={[styles.actions, { gap: spacing.sm }]}>
            <NoteButton label={deleting ? 'Deleting…' : 'Confirm delete'} onPress={remove} disabled={deleting} />
            <NoteButton label="Cancel" onPress={() => setConfirmDelete(false)} disabled={deleting} />
          </View>
        </View>
      ) : (
        <View style={[styles.actions, { gap: spacing.sm }]}>
          <NoteLink href={{ pathname: '/notes/edit', params: { id: note.id } }} label="Edit note" primary />
          <NoteButton label="Delete note" onPress={() => setConfirmDelete(true)} />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { borderWidth: 1, borderRadius: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
});
