import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { useNotes } from '../utils/useNotesResource';
import { AppIcon } from './AppIcon';
import { LegacyNotesImport } from './LegacyNotesImport';
import { LinkPressable } from './LinkPressable';
import { NoteLink } from './NoteActions';
import { EmptyState } from './EmptyState';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { SkeletonList } from './Skeleton';

export function NotesList() {
  const notes = useNotes();
  const { colors, spacing, typography } = useTheme();

  return (
    <Page width="reading">
      <PageHeader
        title="Notes"
        variant="panel"
        action={<NoteLink href="/notes/new" label="New note" primary />}
      />

      <LegacyNotesImport />

      {notes.status === 'loading' ? (
        <SkeletonList label="Loading notes" />
      ) : notes.status === 'error' ? (
        <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.muted }]}>Could not load your notes.</Text>
      ) : notes.value.length === 0 ? (
        <EmptyState icon="document-text-outline" message="You haven’t created any notes yet." />
      ) : (
        <View role="list" accessibilityLabel="Saved notes" style={{ gap: spacing.sm }}>
          {notes.value.map((note) => (
            <View key={note.id} role="listitem">
              <Link href={{ pathname: '/notes/view', params: { id: note.id } }} asChild>
                <LinkPressable
                  accessibilityLabel={note.title + ', ' + note.subject}
                  feedbackStyle={({ pressed }) => [
                    styles.card,
                    {
                      backgroundColor: pressed ? colors.accentSurface : colors.surface,
                      borderColor: colors.border,
                      padding: spacing.md,
                      gap: spacing.md,
                    },
                  ]}
                >
                  <View style={styles.cardText}>
                    <Text style={[typography.heading, { color: colors.text }]}>{note.title}</Text>
                    <Text style={[typography.body, { color: colors.muted }]}>{note.subject}</Text>
                    <Text numberOfLines={2} style={[typography.body, { color: colors.muted }]}>{note.content}</Text>
                  </View>
                  <AppIcon name="arrow-forward-outline" color={colors.accent} size={20} />
                </LinkPressable>
              </Link>
            </View>
          ))}
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16 },
  cardText: { flex: 1, minWidth: 0 },
});
