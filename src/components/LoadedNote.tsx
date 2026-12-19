import type { ReactNode } from 'react';
import { Text } from 'react-native';
import type { Note } from '../models/Note';
import { useTheme } from '../theme/theme';
import { useNote } from '../utils/useNotesResource';
import { NoteLink } from './NoteActions';
import { Page } from './Page';
import { ScreenSkeleton } from './Skeleton';

export function LoadedNote({ id, children }: { id?: string; children: (note: Note) => ReactNode }) {
  const resource = useNote(id);
  const { colors, typography } = useTheme();

  if (resource.status === 'ready' && resource.value) return children(resource.value);

  if (resource.status === 'loading') return <ScreenSkeleton label="Loading note" />;
  const message = resource.status === 'error' ? 'Could not load the note.' : 'Note not found.';

  return (
    <Page width="reading">
      <NoteLink href="/notes" label="Back to Notes" />
      <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>{message}</Text>
    </Page>
  );
}
