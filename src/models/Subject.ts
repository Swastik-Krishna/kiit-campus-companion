export const daysOfWeek = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
] as const;

export type Day = (typeof daysOfWeek)[number];

export type Subject = {
  id: string;
  name: string;
  faculty: string;
  room: string;
  day: Day;
  // Use zero-padded 24-hour times (HH:mm) in the campus timetable.
  startTime: string;
  endTime: string;
};
