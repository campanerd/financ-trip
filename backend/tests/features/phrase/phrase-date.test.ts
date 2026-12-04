import { describe, expect, it } from 'vitest';
import { phraseDate } from '../../../src/features/phrase/phrase-date';
import type { PhraseDay, PhraseWeek, PhraseWhen } from '../../../src/features/phrase/phrase-reader';
import { addDays, weekdayOf } from '../../../src/shared/iso-date';

// Sexta-feira, 4 de dezembro de 2026
const TODAY = '2026-12-04';
const date = (day: PhraseDay, when: PhraseWhen, week?: PhraseWeek) =>
  phraseDate({ day, when, ...(week ? { week } : {}) }, TODAY);

describe('date helpers', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });

  it('tells the weekday, with sunday as 0', () => {
    expect(weekdayOf(TODAY)).toBe(5);
    expect(weekdayOf('2026-12-06')).toBe(0);
  });
});

describe('the date of a day said in the phrase', () => {
  it('counts the simple days from today', () => {
    expect(date('today', 'past')).toBe('2026-12-04');
    expect(date('yesterday', 'past')).toBe('2026-12-03');
    expect(date('dayBeforeYesterday', 'past')).toBe('2026-12-02');
    expect(date('tomorrow', 'future')).toBe('2026-12-05');
    expect(date('dayAfterTomorrow', 'future')).toBe('2026-12-06');
  });

  it('takes a weekday that already happened as the most recent one, today included', () => {
    expect(date('wednesday', 'past')).toBe('2026-12-02');
    expect(date('friday', 'past')).toBe('2026-12-04');
    expect(date('saturday', 'past')).toBe('2026-11-28');
  });

  it('takes a weekday that is still to come as the next one after today', () => {
    expect(date('wednesday', 'future')).toBe('2026-12-09');
    expect(date('friday', 'future')).toBe('2026-12-11');
    expect(date('saturday', 'future')).toBe('2026-12-05');
  });

  it('puts a weekday in the week said, which starts on sunday', () => {
    expect(date('wednesday', 'future', 'next')).toBe('2026-12-09');
    expect(date('friday', 'future', 'next')).toBe('2026-12-11');
    expect(date('sunday', 'future', 'next')).toBe('2026-12-06');
    expect(date('wednesday', 'past', 'last')).toBe('2026-11-25');
    expect(date('wednesday', 'past', 'this')).toBe('2026-12-02');
    expect(date('saturday', 'future', 'this')).toBe('2026-12-05');
  });

  it('crosses the end of the year', () => {
    expect(phraseDate({ day: 'tuesday', when: 'future', week: 'next' }, '2026-12-30')).toBe(
      '2027-01-05',
    );
  });
});
