import type { Day, Subject } from '../models/Subject';

export function getSubjectsForDay(subjects: readonly Subject[], day: Day): Subject[] {
  // Zero-padded 24-hour times sort chronologically as strings.
  return subjects
    .filter((subject) => subject.day === day)
    .sort((first, second) => first.startTime.localeCompare(second.startTime));
}
