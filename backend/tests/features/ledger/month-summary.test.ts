import { describe, expect, it } from 'vitest';
import {
  availableBalance,
  summarizeMonth,
  transactionsOfMonth,
  tripFund,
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
) => createTransaction({ id: `t${next++}`, kind, amount: money(cents, currency), date, external });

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

    expect(summary.income).toEqual({ BRL: 300000, EUR: 0 });
    expect(summary.expenses).toEqual({ BRL: 50000, EUR: 2000 });
    expect(summary.saved).toEqual({ BRL: 100000, EUR: 0 });
  });

  it('subtracts expenses and money saved from the month, but not external savings', () => {
    expect(summarizeMonth(list, '2026-12').result).toEqual({ BRL: 150000, EUR: -2000 });
  });

  it('is empty for a month without transactions', () => {
    expect(summarizeMonth(list, '2027-01').result).toEqual({ BRL: 0, EUR: 0 });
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

describe('availableBalance and tripFund', () => {
  it('adds every month into the available balance', () => {
    expect(availableBalance(list)).toEqual({ BRL: 160000, EUR: -2000 });
  });

  it('puts every saving into the trip fund, external ones included', () => {
    expect(tripFund(list)).toEqual({ BRL: 600000, EUR: 0 });
  });
});
