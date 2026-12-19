import { sampleEvents } from '../src/data/SampleData';
import { formatEventDate, getCampusDate, groupEvents } from '../src/utils/events';

describe('groupEvents', () => {
  it('includes today in upcoming, sorts both sections, and leaves the input in order', () => {
    expect(groupEvents(sampleEvents, '2027-01-16')).toEqual({
      upcoming: [sampleEvents[2], sampleEvents[0]],
      past: [sampleEvents[1], sampleEvents[3]],
    });
    expect(sampleEvents[0].id).toBe('student-project-showcase');
  });

  it('returns empty sections for an empty calendar', () => {
    expect(groupEvents([], '2027-01-16')).toEqual({ upcoming: [], past: [] });
  });
});

describe('event dates', () => {
  it('switches to the next day at midnight in Bhubaneswar', () => {
    expect(getCampusDate(new Date('2027-01-15T18:29:59Z'))).toBe('2027-01-15');
    expect(getCampusDate(new Date('2027-01-15T18:30:00Z'))).toBe('2027-01-16');
  });

  it('formats a calendar date without shifting the day', () => {
    expect(formatEventDate('2027-01-01')).toBe('1 January 2027');
  });
});
