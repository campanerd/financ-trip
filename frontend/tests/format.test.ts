import { describe, expect, it } from 'vitest';
import {
  formatDayLabel,
  formatMonthLabel,
  formatPercent,
  formatRate,
  relativeTime,
} from '../src/format';

const now = new Date(2026, 11, 1, 14, 30);
const at = (day: number, hour: number, minute: number) =>
  new Date(2026, 11, day, hour, minute).toISOString();

describe('relativeTime', () => {
  it('says "agora" for less than a minute', () => {
    expect(relativeTime(at(1, 14, 30), now)).toBe('agora');
  });

  it('counts minutes within the last hour', () => {
    expect(relativeTime(at(1, 14, 25), now)).toBe('há 5 min');
  });

  it('shows the time for earlier today and yesterday', () => {
    expect(relativeTime(at(1, 9, 5), now)).toBe('hoje às 09:05');
    expect(relativeTime(new Date(2026, 10, 30, 18, 0).toISOString(), now)).toBe('ontem às 18:00');
  });

  it('shows the date for older times', () => {
    expect(relativeTime(new Date(2026, 10, 28, 18, 0).toISOString(), now)).toBe('28/11 às 18:00');
  });
});

describe('month and day labels', () => {
  it('names the month', () => {
    expect(formatMonthLabel('2026-12')).toBe('dezembro de 2026');
  });

  it('says today and yesterday, and the weekday for older days', () => {
    expect(formatDayLabel('2026-12-07', '2026-12-07')).toBe('Hoje');
    expect(formatDayLabel('2026-12-06', '2026-12-07')).toBe('Ontem');
    expect(formatDayLabel('2026-12-04', '2026-12-07')).toBe('sexta, 4 de dezembro');
  });
});

describe('formatRate and formatPercent', () => {
  it('shows the rate with four decimals', () => {
    expect(formatRate(6.0339).replace(/ /g, ' ')).toBe('R$ 6,0339');
  });

  it('shows percentages with a comma', () => {
    expect(formatPercent(3.5)).toBe('3,5%');
  });
});
