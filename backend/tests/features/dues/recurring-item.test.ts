import { describe, expect, it } from 'vitest';
import {
  createRecurringItem,
  occurrenceKey,
  occurrenceMonths,
  parseRecurringItem,
  type RecurringItemInput,
} from '../../../src/features/dues/recurring-item';
import { DomainError } from '../../../src/shared/domain-error';
import { money } from '../../../src/shared/money';

const input = (overrides: Partial<RecurringItemInput> = {}): RecurringItemInput => ({
  id: 'r1',
  kind: 'expense',
  amount: money(9990, 'BRL'),
  description: 'Internet',
  dayOfMonth: 10,
  startMonth: '2026-11',
  ...overrides,
});

describe('createRecurringItem', () => {
  it('creates a monthly item', () => {
    expect(createRecurringItem(input())).toEqual({
      id: 'r1',
      kind: 'expense',
      amount: money(9990, 'BRL'),
      description: 'Internet',
      dayOfMonth: 10,
      startMonth: '2026-11',
    });
  });

  it('rejects a day outside 1 to 31 and an end before the start', () => {
    expect(() => createRecurringItem(input({ dayOfMonth: 0 }))).toThrow(DomainError);
    expect(() => createRecurringItem(input({ dayOfMonth: 32 }))).toThrow(DomainError);
    expect(() => createRecurringItem(input({ endMonth: '2026-10' }))).toThrow('antes do mês');
  });

  it('reads a stored item', () => {
    const item = createRecurringItem(input({ endMonth: '2027-05' }));

    expect(parseRecurringItem(JSON.parse(JSON.stringify(item)))).toEqual(item);
  });
});

describe('occurrenceMonths', () => {
  it('lists the months from the start until the given month', () => {
    expect(occurrenceMonths(createRecurringItem(input()), '2027-01')).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
    ]);
  });

  it('stops at the end month', () => {
    expect(
      occurrenceMonths(createRecurringItem(input({ endMonth: '2026-12' })), '2027-03'),
    ).toEqual(['2026-11', '2026-12']);
  });

  it('is empty before the start', () => {
    expect(occurrenceMonths(createRecurringItem(input()), '2026-10')).toEqual([]);
  });

  it('builds a key per item and month', () => {
    expect(occurrenceKey('r1', '2026-12')).toBe('recurring:r1:2026-12');
  });
});
