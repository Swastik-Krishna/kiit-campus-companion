import { createContext, useContext, useEffect, useMemo, type PropsWithChildren } from 'react';
import { AppState, Platform } from 'react-native';
import { firebaseProjectId } from '../config/firebase';
import type { Pyq, TimetableGroup } from '../models/CampusRecords';
import { createSemesterService } from '../services/SemesterService';
import { createPyqSubmissionService } from '../services/PyqSubmissionService';
import { createPyqCatalog } from '../services/PyqCatalogService';
import { createRecentCollection } from '../services/RecentCollection';
import { mediaProvider } from '../services/media';
import { pdfDraftStore } from '../services/PdfDraftStore';
import { createCampusActivityService } from '../services/CampusActivityService';
import { createCachedCollection } from '../services/CachedCollection';
import { createCampusRecordsRepository } from '../services/FirestoreCampusRecords';
import { createFirestoreService } from '../services/FirestoreService';
import { createNotesService } from '../services/NotesService';
import { remindersSupported } from '../services/ReminderService';
import { StorageService } from '../services/StorageService';
import { createTimetableRequestService } from '../services/TimetableRequestService';
import { isCampusEvent, isEventAnnouncement, isEventSeries, isPyq, isTimetableSlot } from '../utils/recordValidation';
import { useProfile } from './ProfileProvider';

function createCampusData(uid: string) {
  const remote = createFirestoreService(uid);
  const records = createCampusRecordsRepository(uid);
  const projectKey = 'kiit-campus:sync:' + encodeURIComponent(firebaseProjectId);
  const userKey = projectKey + ':' + encodeURIComponent(uid);

  const activity = createCampusActivityService(StorageService, userKey + ':activity:', records, remindersSupported);
  const submissions = createPyqSubmissionService(StorageService, userKey, records, mediaProvider, pdfDraftStore);
  return {
    records, userKey, submissions,
    notes: createNotesService(StorageService, { scope: userKey, remote }),
    activity,
    myPapers: createCachedCollection(StorageService, userKey + ':my-papers', [], (value): value is Pyq => isPyq(value) && value.uploadedBy === uid, async () => (await records.fetchOwnPyqs()).filter((paper) => paper.uploadedBy === uid)),
    eventSeries: createCachedCollection(StorageService, userKey + ':event-series', [], isEventSeries, records.fetchSeries),
    announcements: createCachedCollection(StorageService, userKey + ':event-announcements', [], isEventAnnouncement, records.fetchAnnouncements),
    campusEvents: createCachedCollection(StorageService, userKey + ':campus-events', [], isCampusEvent, records.fetchEvents),
    recent: createRecentCollection(StorageService, userKey + ':recent', activity, records.fetchRecent),
    semesters: createSemesterService(StorageService, userKey + ':semesters', records),
  };
}

function createGroupData(base: ReturnType<typeof createCampusData>, group: TimetableGroup) {
  // Include the group in the key and keep each account's private cache separate.
  const key = base.userKey + ':classes:' + encodeURIComponent(JSON.stringify(group));
  return {
    group,
    catalog: createPyqCatalog(StorageService, base.userKey, base.records, group.branch, group.semester),
    timetable: createCachedCollection(StorageService, key, [], isTimetableSlot, () => base.records.fetchSlots(group)),
    timetableRequest: createTimetableRequestService(StorageService, key + ':request', () => base.records.requestTimetable(group)),
  };
}

type CampusData = ReturnType<typeof createCampusData> & ReturnType<typeof createGroupData>;
const CampusDataContext = createContext<CampusData | null>(null);

export function CampusDataProvider({ uid, children }: PropsWithChildren<{ uid: string }>) {
  const { state } = useProfile();
  const profile = state.status === 'ready' ? state.profile : null;
  const branch = profile?.branch ?? '';
  const semester = profile?.semester ?? 0;
  const section = profile?.section ?? '';
  const base = useMemo(() => createCampusData(uid), [uid]);
  const groupData = useMemo(() => createGroupData(base, { branch, semester, section }), [base, branch, semester, section]);
  const data = useMemo(() => ({ ...base, ...groupData }), [base, groupData]);

  useEffect(() => {
    const syncNotes = () => { void data.notes.sync().catch(() => {}); };
    const syncActivity = () => { void data.activity.sync().then(() => data.recent.refresh()).catch(() => {}); };
    const syncSubmissions = () => { void data.submissions.sync().then(() => data.myPapers.refresh()).catch(() => {}); };
    const refresh = (initial = false) => {
      if (!initial && AppState.currentState === 'background') return;
      syncNotes();
      syncActivity();
      syncSubmissions();
      for (const collection of [data.timetable, data.campusEvents, data.announcements, data.eventSeries, data.recent, data.semesters, data.catalog.subjects, data.myPapers]) {
        void collection.refresh().catch(() => {});
      }
      void data.timetableRequest.sync().catch(() => {});
    };
    const unsubscribe = data.notes.subscribe(syncNotes);
    const unsubscribeActivity = data.activity.subscribe(syncActivity);
    const unsubscribeSubmissions = data.submissions.subscribe(syncSubmissions);
    const unsubscribeOwn = data.myPapers.subscribeState((state) => {
      if (state.status === 'ready' && !state.cached) void data.submissions.reconcile(state.items).catch(() => {});
    });
    refresh(true);
    const timer = setInterval(() => refresh(), 60_000);
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    const reconnectGrades = () => { void data.semesters.refresh().catch(() => {}); };
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('online', reconnectGrades);
    return () => {
      unsubscribe();
      unsubscribeActivity();
      unsubscribeSubmissions();
      unsubscribeOwn();
      clearInterval(timer);
      appState.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('online', reconnectGrades);
    };
  }, [data]);

  return <CampusDataContext.Provider value={data}>{children}</CampusDataContext.Provider>;
}

export function useCampusData() {
  const data = useContext(CampusDataContext);
  if (!data) throw new Error('Campus data requires a signed-in user.');
  return data;
}
