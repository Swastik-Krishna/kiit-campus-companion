import { collection, deleteDoc, doc, getDocsFromServer, setDoc, Timestamp } from 'firebase/firestore';
import { isEvent, isNote, isSubject } from '../utils/campusRecords';
import { getCampusDate } from '../utils/events';
import { isCampusEvent } from '../utils/recordValidation';
import { getCampusFirestore } from './firestoreAccess';
import type { CampusDataSource } from './CampusDataSource';

export function createFirestoreService(uid: string): CampusDataSource {
  function database() {
    return getCampusFirestore(uid);
  }

  return {
    async fetchNotes() {
      const snapshot = await getDocsFromServer(collection(database(), 'users', uid, 'notes'));
      // Use the document ID as the identity, including for records created outside the app.
      return snapshot.docs.map((record) => {
        const note = { ...record.data(), id: record.id };
        if (!isNote(note)) throw new Error('A Firestore note has an invalid format.');
        return note;
      });
    },

    async putNote({ id, title, subject, content, createdAt }) {
      await setDoc(doc(database(), 'users', uid, 'notes', id), { title, subject, content, createdAt });
    },

    async deleteNote(id) {
      await deleteDoc(doc(database(), 'users', uid, 'notes', id));
    },

    async fetchTimetable() {
      const snapshot = await getDocsFromServer(collection(database(), 'users', uid, 'timetable'));
      return snapshot.docs.map((record) => ({ ...record.data(), id: record.id })).filter(isSubject);
    },

    async fetchEvents() {
      const snapshot = await getDocsFromServer(collection(database(), 'events'));
      return snapshot.docs.flatMap((record) => {
        const fields = record.data();
        const legacy = { ...fields, id: record.id };
        if (isEvent(legacy)) return [legacy];
        // The existing Events tab can show editions until its Step 5 redesign.
        const edition = { ...legacy, startAt: fields.startAt instanceof Timestamp ? fields.startAt.toDate().toISOString() : fields.startAt,
          endAt: fields.endAt instanceof Timestamp ? fields.endAt.toDate().toISOString() : fields.endAt };
        return isCampusEvent(edition) ? [{ id: edition.id, name: edition.title, date: getCampusDate(new Date(edition.startAt)), location: edition.venue, description: edition.description }] : [];
      });
    },
  };
}
