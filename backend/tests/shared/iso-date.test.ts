import { describe, expect, it } from 'vitest';
import {
  addMonths,
  dateInMonth,
  daysInMonth,
  isIsoDate,
  isYearMonth,
  monthsBetween,
  todayIso,
  yearMonthOf,
  daysBetween,
} from '../../src/shared/iso-date';

describe('iso dates', () => {
  it('accepts real dates only', () => {
    expect(isIsoDate('2026-12-07')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('07/12/2026')).toBe(false);
  });

  it('accepts real months only', () => {
    expect(isYearMonth('2026-12')).toBe(true);
    expect(isYearMonth('2026-00')).toBe(false);
  });

  it('uses the local date for today', () => {
    expect(todayIso(() => new Date(2026, 11, 7, 23, 59))).toBe('2026-12-07');
  });

  it('takes the month of a date', () => {
    expect(yearMonthOf('2026-12-07')).toBe('2026-12');
  });

  it('adds months across years in both directions', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-05', 14)).toBe('2027-07');
  });

  it('counts the months between two months', () => {
    expect(monthsBetween('2026-11', '2027-02')).toBe(3);
    expect(monthsBetween('2026-11', '2026-11')).toBe(0);
  });

  it('knows the length of each month, including leap years', () => {
    expect(daysInMonth('2026-02')).toBe(28);
    expect(daysInMonth('2028-02')).toBe(29);
    expect(daysInMonth('2026-12')).toBe(31);
  });

  it('clamps the day to the end of the month', () => {
    expect(dateInMonth('2026-02', 31)).toBe('2026-02-28');
    expect(dateInMonth('2026-12', 7)).toBe('2026-12-07');
  });

  it('counts the days between two dates, across months and years', () => {
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(30);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2027-03-01', '2027-02-27')).toBe(-2);
    expect(daysBetween('2026-12-02', '2026-12-02')).toBe(0);
  });
});
