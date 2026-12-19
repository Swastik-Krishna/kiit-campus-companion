import type {
  CampusEvent, CatalogSubject, EventAnnouncement, EventReminder, EventSeries, ExamType, Pyq, PyqSubmission,
  RecentItem, SavedSemester, TimetableGroup, TimetableSlot,
} from '../models/CampusRecords';

export interface CampusRecordsRepository {
  fetchSlots(group: TimetableGroup): Promise<TimetableSlot[]>;
  requestTimetable(group: TimetableGroup): Promise<string>;
  fetchSubjects(branch: string, semester: number): Promise<CatalogSubject[]>;
  fetchSeries(): Promise<EventSeries[]>;
  fetchEvents(): Promise<CampusEvent[]>;
  fetchAnnouncements(): Promise<EventAnnouncement[]>;
  fetchApprovedPyqs(subjectCode: string, examType: ExamType): Promise<Pyq[]>;
  fetchOwnPyqs(): Promise<Pyq[]>;
  submitPyq(input: PyqSubmission, submissionId?: string): Promise<string>;
  fetchSemesters(): Promise<SavedSemester[]>;
  saveSemester(value: SavedSemester): Promise<void>;
  deleteSemester(semester: number): Promise<void>;
  fetchEventReminders(): Promise<EventReminder[]>;
  saveEventReminder(value: EventReminder): Promise<void>;
  removeEventReminder(eventId: string): Promise<void>;
  fetchRecent(): Promise<RecentItem[]>;
  recordRecent(item: RecentItem): Promise<void>;
  saveSlot(group: TimetableGroup, slot: TimetableSlot): Promise<void>;
  saveSubject(subject: CatalogSubject): Promise<void>;
  saveSeries(series: EventSeries): Promise<void>;
  saveEvent(event: CampusEvent): Promise<void>;
  createNextEdition(seriesId: string, startAt: string, endAt: string): Promise<CampusEvent>;
  savePyq(pyq: Pyq): Promise<void>;
  fetchPendingPyqs(): Promise<Pyq[]>;
  updateRollNumber(targetUid: string, rollNo: string): Promise<void>;
  approvePyq(id: string): Promise<void>;
}
