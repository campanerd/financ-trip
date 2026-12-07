import { describe, expect, it } from 'vitest';
import { monthlySaving } from '../../../src/features/goal/monthly-saving';
import { money } from '../../../src/shared/money';

describe('monthly saving', () => {
  it('divides what is missing by the months left, counting the current and the deadline month', () => {
    // Dezembro, janeiro, fevereiro e março: 4 meses
    expect(monthlySaving(money(400000, 'BRL'), '2026-12', '2027-03')).toEqual({
      kind: 'save',
      months: 4,
      perMonth: money(100000, 'BRL'),
    });
  });

  it('has one month to save when the deadline is this month', () => {
    expect(monthlySaving(money(250000, 'BRL'), '2026-12', '2026-12')).toEqual({
      kind: 'save',
      months: 1,
      perMonth: money(250000, 'BRL'),
    });
  });

  it('rounds up to the next cent, so saving that every month reaches the goal', () => {
    const result = monthlySaving(money(1000, 'BRL'), '2026-12', '2027-02');

    expect(result).toEqual({ kind: 'save', months: 3, perMonth: money(334, 'BRL') });
    expect(334 * 3).toBeGreaterThanOrEqual(1000);
  });

  it('counts across the change of year', () => {
    expect(monthlySaving(money(1200, 'EUR'), '2026-11', '2027-10')).toEqual({
      kind: 'save',
      months: 12,
      perMonth: money(100, 'EUR'),
    });
  });

  it('keeps the currency of what is missing', () => {
    const result = monthlySaving(money(900, 'EUR'), '2026-12', '2027-02');

    expect(result).toMatchObject({ kind: 'save', perMonth: { cents: 300, currency: 'EUR' } });
  });

  it('says it is late when the deadline month has passed and money is still missing', () => {
    expect(monthlySaving(money(5000, 'BRL'), '2026-12', '2026-11')).toEqual({ kind: 'late' });
    expect(monthlySaving(money(5000, 'BRL'), '2026-12', '2025-01')).toEqual({ kind: 'late' });
  });

  it('gives nothing when nothing is missing, even after the deadline', () => {
    expect(monthlySaving(money(0, 'BRL'), '2026-12', '2027-03')).toBeUndefined();
    expect(monthlySaving(money(0, 'BRL'), '2026-12', '2026-01')).toBeUndefined();
  });
});
