import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Note, NoteDraft } from '../models/Note';
import { useTheme } from '../theme/theme';
import { noteFields, validateNote } from '../utils/notes';
import { useCampusData } from './CampusDataProvider';
import { NoteButton, NoteLink } from './NoteActions';
import { Page } from './Page';
import { PageHeader } from './PageHeader';

export function NoteEditor({ note }: { note?: Note }) {
  const { colors, spacing, typography } = useTheme();
  const router = useRouter();
  const { notes } = useCampusData();
  const [draft, setDraft] = useState<NoteDraft>(note ?? { title: '', subject: '', content: '' });
  const [showValidation, setShowValidation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState(false);
  const saveInProgress = useRef(false);
  const { values, errors } = validateNote(draft);
  const cancel = note ? { pathname: '/notes/view' as const, params: { id: note.id } } : '/notes' as const;

  async function save() {
    if (saveInProgress.current) return;
    setShowValidation(true);
    setFailure(false);
    if (Object.keys(errors).length) return;

    saveInProgress.current = true;
    setSaving(true);
    try {
      const saved = note ? await notes.update(note.id, values) : await notes.create(values);
      router.dismissTo({ pathname: '/notes/view', params: { id: saved.id } });
    } catch {
      setFailure(true);
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page width="reading" keyboardShouldPersistTaps="handled">
        <PageHeader variant="panel" title={note ? 'Edit note' : 'New note'} />

        {noteFields.map(({ key, label }) => {
          const error = showValidation ? errors[key] : undefined;
          const multiline = key === 'content';
          return (
            <View key={key} style={{ gap: spacing.sm }}>
              <Text nativeID={`note-label-${key}`} style={[typography.label, { color: colors.text }]}>{label}</Text>
              <TextInput
                accessibilityLabel={label}
                aria-labelledby={`note-label-${key}`}
                {...Platform.select({
                  web: { 'aria-invalid': !!error, 'aria-describedby': error ? `note-error-${key}` : undefined },
                  default: { accessibilityHint: error },
                })}
                autoCapitalize="sentences"
                editable={!saving}
                multiline={multiline}
                value={draft[key]}
                onChangeText={(text) => setDraft((current) => ({ ...current, [key]: text }))}
                style={[
                  typography.body,
                  styles.input,
                  multiline && styles.multiline,
                  {
                    padding: spacing.md,
                    borderColor: error ? colors.error : colors.inputBorder,
                    color: colors.text,
                    backgroundColor: colors.surface,
                  },
                ]}
              />
              {error && (
                <Text nativeID={`note-error-${key}`} accessibilityRole="alert" style={[typography.label, { color: colors.error }]}>
                  {error}
                </Text>
              )}
            </View>
          );
        })}

        {failure && (
          <Text accessibilityRole="alert" style={[typography.body, { color: colors.text }]}>
            Could not save the note. Your draft is still here.
          </Text>
        )}
        <View style={[styles.actions, { gap: spacing.sm }]}>
          <NoteButton label={saving ? 'Saving…' : 'Save note'} onPress={save} disabled={saving} primary />
          {!saving && <NoteLink href={cancel} label="Cancel" />}
        </View>
      </Page>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 48 },
  multiline: { minHeight: 160, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
});
