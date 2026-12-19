import {
  collection, deleteDoc, doc, getDocFromServer, getDocsFromServer, query, runTransaction,
  serverTimestamp, setDoc, Timestamp, updateDoc, where, type DocumentData, type Query,
} from 'firebase/firestore';
import type { CampusRecordsRepository } from './CampusRecordsRepository';
import { getCampusFirestore } from './firestoreAccess';
import { isEvent } from '../utils/campusRecords';
import { calculateSGPA } from '../utils/semesterGrades';
import { cloneEdition, latestEdition, legacyEdition } from '../utils/eventEditions';
import {
  addRecentItem, isCampusEvent, isCatalogSubject, isDocumentSegment, isEventAnnouncement, isEventReminder, isEventSeries,
  isPositiveInteger, isPyq, isRecentItem, isSavedSemester, isTimetableSlot, timetableGroupId,
} from '../utils/recordValidation';

async function readList<T>(
  source: Query<DocumentData>,
  decode: (data: DocumentData, id: string) => unknown,
  valid: (value: unknown) => value is T,
): Promise<T[]> {
  const snapshot = await getDocsFromServer(source);
  return snapshot.docs.map((record) => decode(record.data(), record.id)).filter(valid);
}

function idRecord(data: DocumentData, id: string) {
  return { ...data, id };
}

function iso(value: unknown) {
  return value instanceof Timestamp ? value.toDate().toISOString() : value;
}

function timestamp(value: string) {
  return Timestamp.fromDate(new Date(value));
}

function assertValid(valid: boolean, label: string) {
  if (!valid) throw new Error('Invalid ' + label + '.');
}

export function createCampusRecordsRepository(uid: string): CampusRecordsRepository {
  const db = () => getCampusFirestore(uid);

  return {
    async fetchSlots(group) {
      return readList(collection(db(), 'timetables', timetableGroupId(group), 'slots'), idRecord, isTimetableSlot)
        .then((slots) => slots.sort((a, b) => a.day - b.day || a.startTime.localeCompare(b.startTime)));
    },

    async requestTimetable(group) {
      // A stable ID makes retries safe after a timeout or a second device submission.
      const groupId = timetableGroupId(group);
      const target = doc(db(), 'requests', encodeURIComponent(uid) + '_' + groupId);
      const alreadySent = async () => {
        const snapshot = await getDocFromServer(target);
        return snapshot.exists() && snapshot.data().requestedBy === uid;
      };
      if (await alreadySent().catch(() => false)) return target.id;
      try {
        await setDoc(target, {
          branch: group.branch.trim(),
          semester: group.semester,
          section: group.section.trim(),
          requestedBy: uid,
          status: 'pending',
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        if (!(await alreadySent().catch(() => false))) throw error;
      }
      return target.id;
    },

    async fetchSubjects(branch, semester) {
      assertValid(branch.trim().length > 0 && isPositiveInteger(semester), 'subject filter');
      const source = query(collection(db(), 'subjects'), where('branches', 'array-contains', branch), where('semester', '==', semester));
      return readList(source, (data, id) => ({ ...data, subjectCode: id }), isCatalogSubject);
    },

    async fetchSeries() {
      return readList(collection(db(), 'eventSeries'), idRecord, isEventSeries);
    },

    async fetchEvents() {
      const snapshot = await getDocsFromServer(collection(db(), 'events'));
      return snapshot.docs.flatMap((record) => {
        const data = record.data();
        const event = { ...data, id: record.id, startAt: iso(data.startAt), endAt: iso(data.endAt) };
        if (isCampusEvent(event)) return [event];
        const old = { ...data, id: record.id };
        return isEvent(old) ? [legacyEdition(old)] : [];
      });
    },

    async fetchAnnouncements() {
      return readList(collection(db(), 'eventAnnouncements'), (data, id) => ({
        ...data, eventId: id, publishedAt: iso(data.publishedAt),
      }), isEventAnnouncement);
    },

    async fetchApprovedPyqs(subjectCode, examType) {
      assertValid(isDocumentSegment(subjectCode) && (examType === 'mid' || examType === 'end'), 'paper filter');
      const source = query(collection(db(), 'pyqs'), where('status', '==', 'approved'),
        where('subjectCode', '==', subjectCode), where('examType', '==', examType));
      return readList(source, idRecord, isPyq).then((papers) => papers.sort((a, b) => b.year - a.year));
    },

    async fetchOwnPyqs() {
      return readList(query(collection(db(), 'pyqs'), where('uploadedBy', '==', uid)), idRecord, isPyq);
    },

    async submitPyq(input, submissionId) {
      if (submissionId !== undefined) assertValid(isDocumentSegment(submissionId), 'submission ID');
      const target = submissionId ? doc(db(), 'pyqs', submissionId) : doc(collection(db(), 'pyqs'));
      const paper = { ...input, id: target.id, uploadedBy: uid, status: 'pending' };
      assertValid(isPyq(paper), 'paper submission');
      const { id, ...fields } = paper;
      const alreadySubmitted = async () => {
        const snapshot = await getDocFromServer(target);
        const existing = snapshot.data();
        return existing?.uploadedBy === uid && existing.subjectCode === input.subjectCode &&
          existing.examType === input.examType && existing.year === input.year && existing.fileUrl === input.fileUrl;
      };
      if (submissionId && await alreadySubmitted().catch(() => false)) return id;
      try { await setDoc(target, fields); }
      catch (error) { if (!(submissionId && await alreadySubmitted().catch(() => false))) throw error; }
      return id;
    },

    async fetchSemesters() {
      return readList(collection(db(), 'users', uid, 'semesters'), (data, id) => ({
        courses: data.courses, semester: Number(id),
      }), isSavedSemester).then((semesters) => semesters.sort((a, b) => a.semester - b.semester));
    },

    async saveSemester(value) {
      assertValid(isSavedSemester(value) && calculateSGPA(value.courses).status === 'ok', 'semester');
      await setDoc(doc(db(), 'users', uid, 'semesters', String(value.semester)), { courses: value.courses });
    },

    async deleteSemester(semester) {
      assertValid(Number.isSafeInteger(semester) && semester > 0, 'semester');
      await deleteDoc(doc(db(), 'users', uid, 'semesters', String(semester)));
    },

    async fetchEventReminders() {
      return readList(collection(db(), 'users', uid, 'eventReminders'), (data, id) => ({
        ...data, eventId: id, remindAt: iso(data.remindAt),
      }), isEventReminder);
    },

    async saveEventReminder(value) {
      assertValid(isEventReminder(value), 'event reminder');
      const { eventId, remindAt, ...fields } = value;
      await setDoc(doc(db(), 'users', uid, 'eventReminders', eventId), { ...fields, remindAt: timestamp(remindAt) });
    },

    async removeEventReminder(eventId) {
      assertValid(isDocumentSegment(eventId), 'event ID');
      await deleteDoc(doc(db(), 'users', uid, 'eventReminders', eventId));
    },

    async fetchRecent() {
      const result = await getDocFromServer(doc(db(), 'users', uid, 'recent', 'activity'));
      const items = result.data()?.items;
      if (!Array.isArray(items)) return [];
      return items.filter((item) => item && typeof item === 'object').map((item) => ({ ...item, viewedAt: iso(item.viewedAt) })).filter(isRecentItem);
    },

    async recordRecent(item) {
      assertValid(isRecentItem(item), 'recent activity');
      const database = db();
      const target = doc(database, 'users', uid, 'recent', 'activity');
      await runTransaction(database, async (transaction) => {
        const snapshot = await transaction.get(target);
        const previous = snapshot.data()?.items ?? [];
        if (!Array.isArray(previous)) throw new Error('Invalid recent activity.');
        const items = previous.filter((entry) => entry && typeof entry === 'object').map((entry) => ({ ...entry, viewedAt: iso(entry.viewedAt) }));
        if (!items.every(isRecentItem)) throw new Error('Invalid recent activity.');
        const next = addRecentItem(items, item);
        transaction.set(target, { items: next.map(({ viewedAt, ...fields }) => ({ ...fields, viewedAt: timestamp(viewedAt) })) });
      });
    },

    async saveSlot(group, slot) {
      assertValid(isTimetableSlot(slot), 'timetable slot');
      const { id, ...fields } = slot;
      await setDoc(doc(db(), 'timetables', timetableGroupId(group), 'slots', id), fields);
    },

    async saveSubject(subject) {
      assertValid(isCatalogSubject(subject), 'subject');
      const { subjectCode, ...fields } = subject;
      await setDoc(doc(db(), 'subjects', subjectCode), fields);
    },

    async saveSeries(series) {
      assertValid(isEventSeries(series), 'event series');
      const { id, ...fields } = series;
      await setDoc(doc(db(), 'eventSeries', id), fields);
    },

    async saveEvent(event) {
      assertValid(isCampusEvent(event), 'event');
      const { id, startAt, endAt, allDay: _legacy, ...fields } = event;
      const database = db();
      const target = doc(database, 'events', id);
      const announcement = doc(database, 'eventAnnouncements', id);
      await runTransaction(database, async (transaction) => {
        const existing = await transaction.get(target);
        const published = await transaction.get(announcement);
        transaction.set(target, { ...fields, startAt: timestamp(startAt), endAt: timestamp(endAt) });
        if (!existing.exists() && !published.exists() && event.status !== 'completed' && Date.parse(endAt) > Date.now()) {
          transaction.set(announcement, { title: event.title, venue: event.venue, publishedAt: serverTimestamp() });
        }
      });
    },

    async createNextEdition(seriesId, startAt, endAt) {
      assertValid(isDocumentSegment(seriesId), 'series ID');
      const database = db();
      const editions = await readList(query(collection(database, 'events'), where('seriesId', '==', seriesId)), (data, id) => ({
        ...data, id, startAt: iso(data.startAt), endAt: iso(data.endAt),
      }), isCampusEvent);
      const latest = latestEdition(editions, seriesId);
      if (!latest) throw new Error('No edition exists to clone.');
      const edition = cloneEdition(latest, startAt, endAt, uid, new Date());
      const { id, startAt: start, endAt: end, ...fields } = edition;
      const target = doc(database, 'events', id);
      await runTransaction(database, async (transaction) => {
        const announcement = doc(database, 'eventAnnouncements', id);
        const existing = await transaction.get(target);
        const published = await transaction.get(announcement);
        if (existing.exists()) throw new Error('An edition already exists with this start time.');
        transaction.set(target, { ...fields, startAt: timestamp(start), endAt: timestamp(end) });
        if (!published.exists() && edition.status !== 'completed' && Date.parse(end) > Date.now()) {
          transaction.set(announcement, { title: edition.title, venue: edition.venue, publishedAt: serverTimestamp() });
        }
      });
      return edition;
    },

    async savePyq(pyq) {
      assertValid(isPyq(pyq), 'paper');
      const { id, ...fields } = pyq;
      await setDoc(doc(db(), 'pyqs', id), fields);
    },

    async fetchPendingPyqs() {
      return readList(query(collection(db(), 'pyqs'), where('status', '==', 'pending')), idRecord, isPyq);
    },

    async updateRollNumber(targetUid, rollNo) {
      assertValid(isDocumentSegment(targetUid) && rollNo.trim().length > 0, 'roll number');
      await updateDoc(doc(db(), 'users', targetUid), { rollNo: rollNo.trim() });
    },

    async approvePyq(id) {
      assertValid(isDocumentSegment(id), 'paper ID');
      await updateDoc(doc(db(), 'pyqs', id), { status: 'approved' });
    },
  };
}
