import { sampleSubjects } from '../src/data/SampleData';
import { getSubjectsForDay } from '../src/utils/timetable';

describe('getSubjectsForDay', () => {
  it('sorts the selected day by start time without changing the source order', () => {
    const reversed = [...sampleSubjects].reverse();
    const originalOrder = reversed.map((subject) => subject.id);

    const monday = getSubjectsForDay(reversed, 'Monday');

    expect(monday.map((subject) => subject.id)).toEqual([
      'mon-data-structures',
      'mon-discrete-mathematics',
      'mon-programming-lab',
    ]);
    expect(reversed.map((subject) => subject.id)).toEqual(originalOrder);
  });

  it('returns an empty list for a day with no classes', () => {
    expect(getSubjectsForDay(sampleSubjects, 'Sunday')).toEqual([]);
  });

  it('returns an empty list for an empty timetable', () => {
    expect(getSubjectsForDay([], 'Monday')).toEqual([]);
  });
});
