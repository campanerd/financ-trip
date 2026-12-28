import { describe, expect, it } from 'vitest';
import {
  averageSaving,
  projectBalance,
  projectGoal,
  savingHistory,
} from '../../../src/features/goal/projection';
import { createTransaction } from '../../../src/features/ledger/transaction';
import { money } from '../../../src/shared/money';

let counter = 0;
const saving = (date: string, cents: number, external = false) =>
  createTransaction({
    id: `t${(counter += 1)}`,
    kind: 'saving',
    amount: money(cents, 'BRL'),
    date,
    external,
  });

describe('saving history', () => {
  it('has no average before anything was saved', () => {
    expect(savingHistory([], '2026-12')).toBeUndefined();
    const expense = createTransaction({
      id: 'e',
      kind: 'expense',
      amount: money(5000, 'BRL'),
      date: '2026-11-10',
    });
    expect(savingHistory([expense], '2026-12')).toBeUndefined();
  });

  it('counts the complete months from the first saving to last month, with zero for empty ones', () => {
    const list = [saving('2026-09-10', 30000), saving('2026-11-05', 60000)];

    // Setembro, outubro e novembro: 3 meses, outubro sem nada
    expect(savingHistory(list, '2026-12')).toEqual({ saved: { BRL: 90000 }, months: 3 });
  });

  it('leaves the current month out, because it is half done', () => {
    const list = [saving('2026-11-10', 50000), saving('2026-12-02', 99900)];

    expect(savingHistory(list, '2026-12')).toEqual({ saved: { BRL: 50000 }, months: 1 });
  });

  it('uses the current month when it is the only one with a saving', () => {
    expect(savingHistory([saving('2026-12-02', 40000)], '2026-12')).toEqual({
      saved: { BRL: 40000 },
      months: 1,
    });
  });

  it('does not count money the person already had saved, nor future dates', () => {
    const list = [
      saving('2026-10-10', 100000, true),
      saving('2026-11-10', 20000),
      saving('2027-02-01', 80000),
    ];

    expect(savingHistory(list, '2026-12')).toEqual({ saved: { BRL: 20000 }, months: 1 });
    expect(savingHistory([saving('2026-10-10', 100000, true)], '2026-12')).toBeUndefined();
  });

  it('counts a withdrawal as saving less', () => {
    const withdrawal = createTransaction({
      id: 'w',
      kind: 'withdrawal',
      amount: money(5000, 'BRL'),
      date: '2026-11-20',
    });

    expect(savingHistory([saving('2026-11-10', 20000), withdrawal], '2026-12')).toEqual({
      saved: { BRL: 15000 },
      months: 1,
    });
  });

  it('looks only at the fund of the given goal', () => {
    const forCar = createTransaction({
      id: 'car',
      kind: 'saving',
      amount: money(70000, 'BRL'),
      date: '2026-11-10',
      goalId: 'car',
    });
    const forTrip = { ...saving('2026-11-15', 20000), goalId: 'trip' };

    expect(savingHistory([forCar, forTrip], '2026-12', 'trip')).toEqual({
      saved: { BRL: 20000 },
      months: 1,
    });
    expect(savingHistory([forCar], '2026-12', 'trip')).toBeUndefined();
  });

  it('keeps each currency apart, for the screen to convert', () => {
    const euro = createTransaction({
      id: 'eur',
      kind: 'saving',
      amount: money(10000, 'EUR'),
      date: '2026-10-01',
    });

    expect(savingHistory([euro, saving('2026-11-01', 5000)], '2026-12')).toEqual({
      saved: { EUR: 10000, BRL: 5000 },
      months: 2,
    });
  });

  it('averages to the nearest cent', () => {
    expect(averageSaving(money(1000, 'BRL'), 3)).toEqual(money(333, 'BRL'));
    expect(averageSaving(money(1001, 'BRL'), 2)).toEqual(money(501, 'BRL'));
  });
});

describe('goal projection', () => {
  it('finds the month the goal is reached, counting this month as the first', () => {
    // Faltam 3.000, guardando 1.000: dez, jan e fev
    expect(projectGoal(money(300000, 'BRL'), money(100000, 'BRL'), '2026-12')).toEqual({
      kind: 'on',
      months: 3,
      month: '2027-02',
    });
  });

  it('rounds the months up when the last one is only partly needed', () => {
    expect(projectGoal(money(250000, 'BRL'), money(100000, 'BRL'), '2026-12')).toMatchObject({
      months: 3,
      month: '2027-02',
    });
  });

  it('reaches the goal this month when one month is enough', () => {
    expect(projectGoal(money(50000, 'BRL'), money(100000, 'BRL'), '2026-12')).toMatchObject({
      months: 1,
      month: '2026-12',
    });
  });

  it('compares with the deadline: ahead, on time or late', () => {
    const on = (deadline: string) =>
      projectGoal(money(300000, 'BRL'), money(100000, 'BRL'), '2026-12', deadline);

    // Bate em fevereiro de 2027
    expect(on('2027-03')).toMatchObject({ monthsBeforeDeadline: 1 });
    expect(on('2027-02')).toMatchObject({ monthsBeforeDeadline: 0 });
    expect(on('2026-11')).toMatchObject({ monthsBeforeDeadline: -3 });
  });

  it('does not talk about a deadline when there is none', () => {
    expect(projectGoal(money(100, 'BRL'), money(100, 'BRL'), '2026-12')).not.toHaveProperty(
      'monthsBeforeDeadline',
    );
  });

  it('says the goal is reached when nothing is missing', () => {
    expect(projectGoal(money(0, 'BRL'), money(100, 'BRL'), '2026-12')).toEqual({
      kind: 'reached',
    });
  });

  it('says it never gets there when nothing is saved per month', () => {
    expect(projectGoal(money(5000, 'BRL'), money(0, 'BRL'), '2026-12')).toEqual({
      kind: 'stalled',
    });
  });

  it('gives up on a date more than 50 years away', () => {
    expect(projectGoal(money(100000000, 'BRL'), money(100, 'BRL'), '2026-12')).toEqual({
      kind: 'too-far',
    });
    expect(projectGoal(money(60000, 'BRL'), money(100, 'BRL'), '2026-12')).toMatchObject({
      months: 600,
    });
  });
});

describe('projection with yield', () => {
  const brl = (cents: number) => money(cents, 'BRL');

  it('gets there sooner because the fund earns', () => {
    // 1.000 + 100 no 1º mês; 1.100 x 1,01 + 100 = 1.211; 1.211 x 1,01 + 100 = 1.323,11
    const growth = { saved: brl(100000), monthly: 1.01 };
    expect(projectGoal(brl(21100), brl(10000), '2026-12', undefined, growth)).toMatchObject({
      months: 2,
      month: '2027-01',
    });
    expect(projectGoal(brl(21100), brl(10000), '2026-12')).toMatchObject({ months: 3 });
  });

  it('may get there only with what the fund earns', () => {
    const growth = { saved: brl(100000), monthly: 1.01 };
    // 1.000 x 1,01 ^ 10 = 1.104,62: 10 meses rendendo depois do atual
    expect(projectGoal(brl(10400), brl(0), '2026-12', undefined, growth)).toMatchObject({
      kind: 'on',
      months: 11,
    });
    expect(
      projectGoal(brl(10400), brl(0), '2026-12', undefined, { ...growth, saved: brl(0) }),
    ).toEqual({ kind: 'stalled' });
  });

  it('gives the same answer as without yield when the fund does not earn', () => {
    const still = { saved: brl(5000), monthly: 1 };
    expect(projectGoal(brl(10000), brl(3000), '2026-12', '2027-06', still)).toEqual(
      projectGoal(brl(10000), brl(3000), '2026-12', '2027-06'),
    );
  });

  it('tells how much the fund should have in a month', () => {
    const growth = { saved: brl(100000), monthly: 1.01 };
    expect(projectBalance(growth, brl(0), '2026-12', '2027-02')).toEqual(brl(102010));
    expect(projectBalance(growth, brl(10000), '2026-12', '2027-02')).toEqual(brl(132311));
    expect(projectBalance(growth, brl(10000), '2026-12', '2026-12')).toEqual(brl(110000));
  });
});
