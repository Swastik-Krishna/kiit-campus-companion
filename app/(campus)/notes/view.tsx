import { useLocalSearchParams } from 'expo-router';
import { LoadedNote } from '../../../src/components/LoadedNote';
import { NoteDetails } from '../../../src/components/NoteDetails';

export default function ViewNoteScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <LoadedNote id={id}>{(note) => <NoteDetails key={note.id} note={note} />}</LoadedNote>;
}
