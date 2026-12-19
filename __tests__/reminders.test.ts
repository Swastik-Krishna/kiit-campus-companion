import { sampleEvents, sampleSubjects } from '../src/data/SampleData';
import { classReminder, eventReminder } from '../src/utils/reminders';

describe('classReminder', () => {
  it('uses the Bhubaneswar calendar when the UTC day is still different', () => {
    const now = new Date('2027-01-03T23:00:00Z');
    expect(classReminder(sampleSubjects[0], now).at.toISOString()).toBe('2027-01-04T03:30:00.000Z');
  });

  it.each(['2027-01-04T03:30:00Z', '2027-01-04T04:21:00Z'])(
    'uses next week at or after the current class start (%s)',
    (value) => {
      const now = new Date(value);
      expect(classReminder(sampleSubjects[0], now).at.toISOString()).toBe('2027-01-11T03:30:00.000Z');
    },
  );

  it('handles Sunday across the end of the month', () => {
    const now = new Date('2027-01-30T19:00:00Z');
    const occurrence = classReminder({ ...sampleSubjects[0], day: 'Sunday' }, now);
    expect(occurrence.at.toISOString()).toBe('2027-01-31T03:30:00.000Z');
  });
});

it('creates an event reminder at 9 a.m. IST on the advertised date', () => {
  const event = sampleEvents[0];
  expect(eventReminder(event)).toMatchObject({
    key: 'event:' + event.id,
    at: new Date('2027-02-05T03:30:00Z'),
  });
});
