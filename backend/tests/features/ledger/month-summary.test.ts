import { describe, expect, it } from 'vitest';
import {
  availableBalance,
  summarizeMonth,
  transactionsOfMonth,
  claimUnassignedSavings,
  goalFund,
  moveGoalFund,
} from '../../../src/features/ledger/month-summary';
import { createTransaction, type TransactionKind } from '../../../src/features/ledger/transaction';
import { type Currency, money } from '../../../src/shared/money';

let next = 0;
const tx = (
  kind: TransactionKind,
  cents: number,
  date: string,
  currency: Currency = 'BRL',
  external = false,
  goalId: string | undefined = 'trip',
) =>
  createTransaction({
    id: `t${next++}`,
    kind,
    amount: money(cents, currency),
    date,
    external,
    goalId,
  });

const list = [
  tx('income', 300000, '2026-12-05'),
  tx('expense', 50000, '2026-12-07'),
  tx('expense', 2000, '2026-12-07', 'EUR'),
  tx('saving', 100000, '2026-12-10'),
  tx('saving', 500000, '2026-12-01', 'BRL', true),
  tx('income', 10000, '2026-11-20'),
];

describe('summarizeMonth', () => {
  it('adds up the month by kind and currency', () => {
    const summary = summarizeMonth(list, '2026-12');

    expect(summary.income).toEqual({ BRL: 300000 });
    expect(summary.expenses).toEqual({ BRL: 50000, EUR: 2000 });
    expect(summary.saved).toEqual({ BRL: 100000 });
  });

  it('subtracts expenses and money saved from the month, but not external savings', () => {
    expect(summarizeMonth(list, '2026-12').result).toEqual({ BRL: 150000, EUR: -2000 });
  });

  it('is empty for a month without transactions', () => {
    expect(summarizeMonth(list, '2027-01').result).toEqual({});
  });
});

describe('transactionsOfMonth', () => {
  it('lists the month from the newest date, keeping the latest entry first on the same day', () => {
    const descriptions = transactionsOfMonth(list, '2026-12').map(
      (item) => `${item.date} ${item.amount.currency}`,
    );

    expect(descriptions).toEqual([
      '2026-12-10 BRL',
      '2026-12-07 EUR',
      '2026-12-07 BRL',
      '2026-12-05 BRL',
      '2026-12-01 BRL',
    ]);
  });
});

describe('availableBalance and goalFund', () => {
  it('adds every month into the available balance', () => {
    expect(availableBalance(list)).toEqual({ BRL: 160000, EUR: -2000 });
  });

  it('puts every saving of the goal into its fund, external ones included', () => {
    expect(goalFund(list, 'trip')).toEqual({ BRL: 600000 });
    expect(goalFund(list, 'car')).toEqual({});
  });

  it('keeps each goal fund apart', () => {
    const both = [...list, tx('saving', 20000, '2026-12-11', 'BRL', false, 'car')];

    expect(goalFund(both, 'trip')).toEqual({ BRL: 600000 });
    expect(goalFund(both, 'car')).toEqual({ BRL: 20000 });
  });
});

describe('withdrawals', () => {
  const withWithdrawal = [...list, tx('withdrawal', 30000, '2026-12-12')];

  it('takes the money out of the goal fund', () => {
    expect(goalFund(withWithdrawal, 'trip')).toEqual({ BRL: 570000 });
  });

  it('gives it back to the month, as saving less', () => {
    const summary = summarizeMonth(withWithdrawal, '2026-12');

    expect(summary.saved).toEqual({ BRL: 70000 });
    expect(summary.result).toEqual({ BRL: 180000, EUR: -2000 });
  });
});

describe('moving savings between goals', () => {
  it('gives savings made before any goal to the first goal', () => {
    const loose = [tx('saving', 10000, '2026-12-01', 'BRL', false, undefined)];

    expect(goalFund(claimUnassignedSavings(loose, 'trip'), 'trip')).toEqual({ BRL: 10000 });
  });

  it('moves a whole fund, withdrawals included, to another goal', () => {
    const moved = moveGoalFund([...list, tx('withdrawal', 30000, '2026-12-12')], 'trip', 'car');

    expect(goalFund(moved, 'trip')).toEqual({});
    expect(goalFund(moved, 'car')).toEqual({ BRL: 570000 });
    expect(moved[0].goalId).toBeUndefined();
  });
});
