import { describe, expect, it } from 'vitest';
import {
  confirmDue,
  dismissDue,
  duesOfMonth,
  type DuesState,
  emptyDues,
  expectedTotals,
  parseRecurringOverrides,
  pendingDues,
  postponeDue,
} from '../../../src/features/dues/dues';
import { createPlannedEntry } from '../../../src/features/dues/planned-entry';
import { createRecurringItem } from '../../../src/features/dues/recurring-item';
import { DomainError } from '../../../src/shared/domain-error';
import { money } from '../../../src/shared/money';

const freela = createPlannedEntry({
  id: 'p1',
  kind: 'income',
  amount: money(20000, 'BRL'),
  dueDate: '2026-12-07',
  description: 'Freela',
});

const internet = createRecurringItem({
  id: 'r1',
  kind: 'expense',
  amount: money(9990, 'BRL'),
  description: 'Internet',
  dayOfMonth: 10,
  startMonth: '2026-11',
});

const state: DuesState = { ...emptyDues, plannedEntries: [freela], recurringItems: [internet] };

describe('pendingDues', () => {
  it('lists what is due up to today, oldest first', () => {
    const pending = pendingDues(state, [], '2026-12-08');

    expect(pending.map((item) => `${item.dueDate} ${item.description}`)).toEqual([
      '2026-11-10 Internet',
      '2026-12-07 Freela',
    ]);
  });

  it('does not ask before the date', () => {
    expect(pendingDues(state, [], '2026-11-09')).toEqual([]);
  });

  it('includes the due date itself', () => {
    expect(pendingDues(state, [], '2026-12-07').map((item) => item.key)).toContain('planned:p1');
  });
});

describe('confirmDue', () => {
  it('turns a planned entry into a transaction and removes it from the plan', () => {
    const [item] = pendingDues(state, [], '2026-12-08').filter((d) => d.origin === 'planned');

    const result = confirmDue(state, item, 't1', '2026-12-08');

    expect(result.transaction).toMatchObject({
      kind: 'income',
      amount: money(20000, 'BRL'),
      date: '2026-12-08',
      sourceKey: 'planned:p1',
    });
    expect(result.state.plannedEntries).toEqual([]);
  });

  it('confirms only one month of a recurring item', () => {
    const [november] = pendingDues(state, [], '2026-12-11');
    const { transaction } = confirmDue(state, november, 't1', '2026-11-10');

    const left = pendingDues(state, [transaction], '2026-12-11').filter(
      (d) => d.origin === 'recurring',
    );

    expect(left.map((d) => d.dueDate)).toEqual(['2026-12-10']);
  });

  it('accepts a corrected amount', () => {
    const [item] = pendingDues(state, [], '2026-11-10');

    expect(
      confirmDue(state, item, 't1', '2026-11-10', money(12000, 'BRL')).transaction.amount,
    ).toEqual(money(12000, 'BRL'));
  });

  it('can confirm early, before the due date', () => {
    const [item] = duesOfMonth(state, [], '2026-12').filter((d) => d.origin === 'planned');

    expect(confirmDue(state, item, 't1', '2026-12-02').state.plannedEntries).toEqual([]);
  });
});

describe('postponeDue and dismissDue', () => {
  it('moves a planned entry to a new date', () => {
    const [item] = pendingDues(state, [], '2026-12-08').filter((d) => d.origin === 'planned');

    const next = postponeDue(state, item, '2026-12-15');

    expect(pendingDues(next, [], '2026-12-08').some((d) => d.origin === 'planned')).toBe(false);
    expect(pendingDues(next, [], '2026-12-15').some((d) => d.origin === 'planned')).toBe(true);
  });

  it('moves one occurrence of a recurring item without touching the other months', () => {
    const [november] = pendingDues(state, [], '2026-11-10');

    const next = postponeDue(state, november, '2026-11-20');

    expect(pendingDues(next, [], '2026-11-19')).toEqual([]);
    expect(duesOfMonth(next, [], '2026-12').map((d) => d.dueDate)).toContain('2026-12-10');
  });

  it('rejects an invalid date', () => {
    const [item] = pendingDues(state, [], '2026-11-10');

    expect(() => postponeDue(state, item, 'amanhã')).toThrow(DomainError);
  });

  it('cancels a planned entry for good, and a recurring item only for that month', () => {
    const due = pendingDues(state, [], '2026-12-08');
    let next = state;
    for (const item of due) {
      next = dismissDue(next, item);
    }

    expect(next.plannedEntries).toEqual([]);
    expect(pendingDues(next, [], '2026-12-08')).toEqual([]);
    expect(pendingDues(next, [], '2026-12-10').map((d) => d.dueDate)).toEqual(['2026-12-10']);
  });
});

describe('duesOfMonth and expectedTotals', () => {
  it('lists everything expected in the month', () => {
    expect(duesOfMonth(state, [], '2026-12').map((d) => d.description)).toEqual([
      'Freela',
      'Internet',
    ]);
  });

  it('adds expected income and expenses apart', () => {
    expect(expectedTotals(duesOfMonth(state, [], '2026-12'))).toEqual({
      income: { BRL: 20000, EUR: 0 },
      expenses: { BRL: 9990, EUR: 0 },
    });
  });
});

describe('parseRecurringOverrides', () => {
  it('keeps valid overrides and drops broken ones', () => {
    expect(
      parseRecurringOverrides({
        a: { skipped: true },
        b: { postponedTo: '2026-12-20' },
        c: { postponedTo: 'ontem' },
        d: 'x',
      }),
    ).toEqual({ a: { skipped: true }, b: { postponedTo: '2026-12-20' } });
  });
});

describe('categories on dues', () => {
  it('passes the category on to the confirmed transaction', () => {
    const rent = createRecurringItem({
      id: 'r2',
      kind: 'expense',
      amount: money(150000, 'BRL'),
      dayOfMonth: 5,
      startMonth: '2026-12',
      category: 'housing',
    });
    const [item] = pendingDues({ ...emptyDues, recurringItems: [rent] }, [], '2026-12-06');

    expect(item.category).toBe('housing');
    expect(confirmDue(emptyDues, item, 't1', '2026-12-06').transaction).toMatchObject({
      category: 'housing',
      description: 'Moradia',
    });
  });
});
