import type { Grade } from '../config/grades';

// The service converts Firestore timestamps to ISO strings for durable local caches.

export type TimetableGroup = { branch: string; semester: number; section: string };

export type TimetableSlot = {
  id: string;
  day: number; // 0 = Sunday, 6 = Saturday
  startTime: string;
  endTime: string;
  subjectCode: string;
  subjectName: string;
  faculty: string;
  room: string;
  type: 'theory' | 'lab';
};

export type CatalogSubject = {
  subjectCode: string; // Firestore document ID
  name: string;
  credits: number;
  semester: number;
  branches: string[];
};

export type EventSeries = {
  id: string;
  name: string;
  about: string;
  coverImage: string;
};

export type EventMedia = {
  type: 'image' | 'video' | 'gif' | 'pdf';
  url: string;
  caption: string;
};

export type CampusEvent = {
  id: string;
  seriesId: string;
  year: number;
  title: string;
  startAt: string;
  endAt: string;
  venue: string;
  description: string;
  media: EventMedia[];
  status: 'upcoming' | 'ongoing' | 'completed';
  createdBy: string;
  // Legacy date-only events are displayed as all-day calendar entries.
  allDay?: boolean;
};

export type ExamType = 'mid' | 'end';
export type ExamTerm = 'spring' | 'autumn';

export type Pyq = {
  id: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  branches: string[];
  examType: ExamType;
  year: number;
  term?: ExamTerm;
  setNumber?: number;
  fileUrl: string;
  status: 'pending' | 'approved';
  uploadedBy: string;
};

export type PyqSubmission = Omit<Pyq, 'id' | 'status' | 'uploadedBy'>;

export type SemesterCourse = {
  name: string;
  credits: number;
  grade: Grade;
};

export type SavedSemester = { semester: number; courses: SemesterCourse[] };

export type EventReminder = {
  eventId: string;
  remindAt: string;
  offsetMinutes: 1440 | 60 | 15;
  notificationId: string;
};

export type RecentItem = {
  kind: 'pyq' | 'event';
  id: string;
  title: string;
  viewedAt: string;
};

export type TimetableRequest = TimetableGroup & {
  requestedBy: string;
  status: 'pending' | 'completed';
  createdAt: string;
};


export type EventAnnouncement = {
  eventId: string;
  title: string;
  venue: string;
  publishedAt: string;
};
