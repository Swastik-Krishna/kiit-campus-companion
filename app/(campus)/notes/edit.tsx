import { useLocalSearchParams } from 'expo-router';
import { LoadedNote } from '../../../src/components/LoadedNote';
import { NoteEditor } from '../../../src/components/NoteEditor';

export default function EditNoteScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <LoadedNote id={id}>{(note) => <NoteEditor key={note.id} note={note} />}</LoadedNote>;
}
