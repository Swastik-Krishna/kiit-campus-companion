import type { Event } from '../models/Event';
import type { Note } from '../models/Note';
import type { Subject } from '../models/Subject';

export interface NotesRemote {
  fetchNotes(): Promise<Note[]>;
  putNote(note: Note): Promise<void>;
  deleteNote(id: string): Promise<void>;
}

export interface CampusDataSource extends NotesRemote {
  fetchTimetable(): Promise<Subject[]>;
  fetchEvents(): Promise<Event[]>;
}
