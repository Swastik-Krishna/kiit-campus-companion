import { gradePoints } from '../src/config/grades';
import { calculateCGPA } from '../src/utils/calculateCGPA';

describe('calculateCGPA', () => {
  it('weights each grade point by its credits and keeps full precision', () => {
    const courses = [
      { gradePoint: 10, credit: 2 },
      { gradePoint: 8, credit: 4 },
      { gradePoint: 7, credit: 1 },
    ];
    expect(calculateCGPA(courses)).toEqual({ status: 'ok', cgpa: 59 / 7 });
  });

  it.each(Object.entries(gradePoints))('maps grade %s to %i points', (grade, points) => {
    expect(calculateCGPA([{ gradePoint: grade, credit: 3 }])).toEqual({ status: 'ok', cgpa: points });
  });

  it('uses a custom grade map and matches case-insensitively', () => {
    expect(calculateCGPA([
      { gradePoint: ' a+ ', credit: '2.5' },
      { gradePoint: ' b ', credit: '1.5' },
    ], { 'A+': 4, B: 3 })).toEqual({ status: 'ok', cgpa: 3.625 });
  });

  it('accepts decimal inputs and counts credits from an F grade', () => {
    expect(calculateCGPA([
      { gradePoint: ' 8.5 ', credit: '.5' },
      { gradePoint: ' f ', credit: ' 0.5 ' },
      { gradePoint: '10', credit: '0' },
    ], { F: 0 })).toEqual({ status: 'ok', cgpa: 4.25 });
  });

  it('ignores unused rows while counting populated ones', () => {
    expect(calculateCGPA([
      { gradePoint: ' ', credit: '' },
      { gradePoint: 8, credit: 1 },
    ])).toEqual({ status: 'ok', cgpa: 8 });
  });

  it('handles no courses and completely blank rows', () => {
    expect(calculateCGPA([])).toEqual({ status: 'empty' });
    expect(calculateCGPA([{ gradePoint: '', credit: '   ' }])).toEqual({ status: 'empty' });
  });

  it('reports zero total credits even with valid grades', () => {
    expect(calculateCGPA([
      { gradePoint: 10, credit: 0 },
      { gradePoint: 0, credit: '0' },
    ])).toEqual({ status: 'zero-credits' });
  });

  it.each([
    { gradePoint: -1, credit: 2, gradePointInvalid: true, creditInvalid: false },
    { gradePoint: 9, credit: '-2', gradePointInvalid: false, creditInvalid: true },
    { gradePoint: 'unknown', credit: 'two', gradePointInvalid: true, creditInvalid: true },
    { gradePoint: '', credit: 2, gradePointInvalid: true, creditInvalid: false },
    { gradePoint: 10, credit: '', gradePointInvalid: false, creditInvalid: true },
    { gradePoint: NaN, credit: Infinity, gradePointInvalid: true, creditInvalid: true },
    { gradePoint: '0xA', credit: '2 credits', gradePointInvalid: true, creditInvalid: true },
  ])('identifies invalid fields in $gradePoint / $credit', ({ gradePoint, credit, ...issue }) => {
    expect(calculateCGPA([
      { gradePoint: 9, credit: 2 },
      { gradePoint, credit },
    ])).toEqual({ status: 'invalid', issues: [{ index: 1, ...issue }] });
  });

  it('reports every invalid row', () => {
    expect(calculateCGPA([
      { gradePoint: 8, credit: 'invalid' },
      { gradePoint: -2, credit: 3 },
    ])).toEqual({
      status: 'invalid',
      issues: [
        { index: 0, gradePointInvalid: false, creditInvalid: true },
        { index: 1, gradePointInvalid: true, creditInvalid: false },
      ],
    });
  });

  it('rejects invalid mapped grade points', () => {
    expect(calculateCGPA([{ gradePoint: 'A', credit: 2 }], { A: -1 })).toEqual({
      status: 'invalid',
      issues: [{ index: 0, gradePointInvalid: true, creditInvalid: false }],
    });
  });

  it('handles values beyond floating-point range without producing Infinity or NaN', () => {
    expect(calculateCGPA([{ gradePoint: Number.MAX_VALUE, credit: 2 }])).toEqual({
      status: 'out-of-range',
    });
    expect(calculateCGPA([
      { gradePoint: 0, credit: Number.MAX_VALUE },
      { gradePoint: 0, credit: Number.MAX_VALUE },
    ])).toEqual({ status: 'out-of-range' });
  });
});
