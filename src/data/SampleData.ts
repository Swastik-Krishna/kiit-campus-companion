import type { Event } from '../models/Event';
import type { Subject } from '../models/Subject';

// Fictional classes and room assignments for the sample timetable.
export const sampleSubjects: readonly Subject[] = [
  {
    id: 'mon-data-structures',
    name: 'Data Structures',
    faculty: 'Prof. S. Das',
    room: 'C-204',
    day: 'Monday',
    startTime: '09:00',
    endTime: '10:00',
  },
  {
    id: 'mon-discrete-mathematics',
    name: 'Discrete Mathematics',
    faculty: 'Prof. R. Mohanty',
    room: 'C-106',
    day: 'Monday',
    startTime: '11:00',
    endTime: '12:00',
  },
  {
    id: 'mon-programming-lab',
    name: 'Programming Lab',
    faculty: 'Prof. A. Patnaik',
    room: 'Lab 2',
    day: 'Monday',
    startTime: '14:00',
    endTime: '16:00',
  },
  {
    id: 'tue-computer-networks',
    name: 'Computer Networks',
    faculty: 'Prof. P. Sahoo',
    room: 'C-302',
    day: 'Tuesday',
    startTime: '10:00',
    endTime: '11:00',
  },
  {
    id: 'wed-data-structures',
    name: 'Data Structures',
    faculty: 'Prof. S. Das',
    room: 'C-204',
    day: 'Wednesday',
    startTime: '09:00',
    endTime: '10:00',
  },
  {
    id: 'thu-computer-networks-lab',
    name: 'Computer Networks Lab',
    faculty: 'Prof. P. Sahoo',
    room: 'Lab 4',
    day: 'Thursday',
    startTime: '13:00',
    endTime: '15:00',
  },
  {
    id: 'fri-discrete-mathematics',
    name: 'Discrete Mathematics',
    faculty: 'Prof. R. Mohanty',
    room: 'C-106',
    day: 'Friday',
    startTime: '11:00',
    endTime: '12:00',
  },
];

// Fictional events for the offline campus calendar.
export const sampleEvents: readonly Event[] = [
  {
    id: 'student-project-showcase',
    name: 'Student Project Showcase',
    date: '2027-02-05',
    location: 'Campus Convention Centre',
    description: 'Explore demos from student teams, ask about their projects, and meet other students working on similar ideas.',
  },
  {
    id: 'campus-photo-walk',
    name: 'Campus Photo Walk',
    date: '2026-11-21',
    location: 'Central Library entrance',
    description: 'Join a relaxed campus walk to practise composition and share photos with the photography club.',
  },
  {
    id: 'open-source-workshop',
    name: 'Open Source Workshop',
    date: '2027-01-16',
    location: 'Computer Lab 2',
    description: 'Bring a laptop to practise reading contribution guides, finding beginner-friendly issues, and opening a pull request.',
  },
  {
    id: 'student-club-fair',
    name: 'Student Club Fair',
    date: '2026-10-09',
    location: 'Student Activity Centre',
    description: 'Meet the student clubs, hear about their activities, and find out how to join.',
  },
];
