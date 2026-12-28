import { describe, expect, it } from 'vitest';
import { parseAppData } from '../../../src/features/data/app-data';
import { createGoal, type Goal } from '../../../src/features/goal/goal';
import {
  adjustGoalBalance,
  changeGoalYield,
  goalBalance,
  transferGoalFund,
} from '../../../src/features/goal/goal-balance';
import { createGoalYield } from '../../../src/features/goal/goal-yield';
import { createTransaction, type Transaction } from '../../../src/features/ledger/transaction';
import { type Currency, money } from '../../../src/shared/money';

const TODAY = '2027-01-01';
const twelvePercent = createGoalYield('annual', 12);

let count = 0;
const move = (
  kind: 'saving' | 'withdrawal',
  cents: number,
  date: string,
  goalId = 'g1',
  currency: Currency = 'BRL',
): Transaction =>
  createTransaction({ id: `t${++count}`, kind, amount: money(cents, currency), date, goalId });

const goal = (id = 'g1', withYield = true): Goal => ({
  ...createGoal({ id, type: 'other', name: id }),
  ...(withYield ? { yield: twelvePercent } : {}),
});

describe('goal balance', () => {
  it('is only what was put in when the goal does not earn', () => {
    const list = [move('saving', 100000, '2026-01-01'), move('withdrawal', 30000, '2026-06-01')];

    expect(goalBalance(goal('g1', false), list, TODAY)).toEqual({
      saved: { BRL: 100000 },
      withdrawn: { BRL: 30000 },
      earned: {},
      balance: { BRL: 70000 },
    });
  });

  it('earns from the date of each saving', () => {
    const list = [move('saving', 100000, '2026-01-01'), move('saving', 100000, '2027-01-01')];

    const result = goalBalance(goal(), list, TODAY);
    expect(result.earned).toEqual({ BRL: 12000 });
    expect(result.balance).toEqual({ BRL: 212000 });
  });

  it('stops earning on what was withdrawn', () => {
    const list = [
      move('withdrawal', 112000, '2027-01-01'),
      move('saving', 100000, '2026-01-01'),
      move('saving', 5000, '2026-01-01', 'other-goal'),
    ];
    expect(goalBalance(goal(), list, '2028-01-01').balance).toEqual({});
    expect(goalBalance(goal(), list, '2028-01-01').earned).toEqual({ BRL: 12000 });
  });

  it('earns in each currency on its own', () => {
    const list = [
      move('saving', 100000, '2026-01-01'),
      move('saving', 50000, '2026-01-01', 'g1', 'EUR'),
    ];
    expect(goalBalance(goal(), list, TODAY).earned).toEqual({ BRL: 12000, EUR: 6000 });
  });

  it('counts a saving with a future date without earning on it yet', () => {
    const list = [move('saving', 100000, '2027-06-01')];
    expect(goalBalance(goal(), list, TODAY).balance).toEqual({ BRL: 100000 });
  });
});

describe('adjusting the balance to the bank', () => {
  const list = [move('saving', 100000, '2026-01-01')];

  it('starts again from the amount in the bank', () => {
    const adjusted = adjustGoalBalance(goal(), list, TODAY, money(111000, 'BRL'));

    expect(goalBalance(adjusted, list, TODAY).balance).toEqual({ BRL: 111000 });
    expect(goalBalance(adjusted, list, TODAY).earned).toEqual({ BRL: 11000 });
    expect(goalBalance(adjusted, list, '2028-01-01').balance).toEqual({ BRL: 124320 });
  });

  it('still counts what is saved later on the same day', () => {
    const before = [...list, move('saving', 20000, TODAY)];
    const adjusted = adjustGoalBalance(goal(), before, TODAY, money(130000, 'BRL'));
    const after = [...before, move('saving', 5000, TODAY)];

    expect(goalBalance(adjusted, before, TODAY).balance).toEqual({ BRL: 130000 });
    expect(goalBalance(adjusted, after, TODAY).balance).toEqual({ BRL: 135000 });
  });

  it('works in a goal without a rate, and may show that the bank has less', () => {
    const adjusted = adjustGoalBalance(goal('g1', false), list, TODAY, money(99000, 'BRL'));
    expect(goalBalance(adjusted, list, '2028-01-01').earned).toEqual({ BRL: -1000 });
  });

  it('still counts a saving from before the adjustment written down later', () => {
    const adjusted = adjustGoalBalance(goal(), list, TODAY, money(111000, 'BRL'));
    const after = [...list, move('saving', 20000, '2026-12-30')];
    expect(goalBalance(adjusted, after, TODAY).balance).toEqual({ BRL: 131000 });
    expect(goalBalance(adjusted, after, TODAY).earned).toEqual({ BRL: 11000 });
  });

  it('changes only the currency of the amount', () => {
    const first = adjustGoalBalance(goal(), list, TODAY, money(111000, 'BRL'));
    const second = adjustGoalBalance(first, list, TODAY, money(500, 'EUR'));
    const third = adjustGoalBalance(second, list, TODAY, money(115000, 'BRL'));
    expect(goalBalance(third, list, TODAY).balance).toEqual({ BRL: 115000, EUR: 500 });
  });
});

describe('changing the rate', () => {
  const list = [move('saving', 100000, '2026-01-01')];

  it('keeps what was already earned when it applies from today', () => {
    const none = changeGoalYield(goal(), undefined, 'today', list, TODAY);
    expect(goalBalance(none, list, '2028-01-01').balance).toEqual({ BRL: 112000 });

    const higher = changeGoalYield(goal(), createGoalYield('annual', 20), 'today', list, TODAY);
    expect(goalBalance(higher, list, '2028-01-01').balance).toEqual({ BRL: 134400 });
  });

  it('calculates everything again when it applies from the start', () => {
    const adjusted = adjustGoalBalance(goal(), list, TODAY, money(150000, 'BRL'));
    const again = changeGoalYield(adjusted, createGoalYield('annual', 20), 'start', list, TODAY);
    expect(goalBalance(again, list, TODAY).balance).toEqual({ BRL: 120000 });
    expect(again.settled).toBeUndefined();
  });

  it('does not settle the yield of today while the CDI is unknown', () => {
    const byCdi = { ...goal(), yield: createGoalYield('cdi', 100) };
    expect(() => changeGoalYield(byCdi, undefined, 'today', list, TODAY)).toThrow('internet');
    expect(changeGoalYield(byCdi, undefined, 'start', list, TODAY).yield).toBeUndefined();
  });
});

describe('moving a fund to another goal', () => {
  it('takes along what was already earned', () => {
    const list = [
      move('saving', 100000, '2026-01-01', 'g1'),
      move('saving', 50000, '2026-01-01', 'g2'),
    ];
    const moved = transferGoalFund([goal('g1'), goal('g2', false)], list, 'g1', 'g2', TODAY);

    const target = moved.goals.find((item) => item.id === 'g2')!;
    expect(goalBalance(target, moved.transactions, TODAY).balance).toEqual({ BRL: 162000 });
    expect(goalBalance(target, moved.transactions, TODAY).saved).toEqual({ BRL: 150000 });
  });

  it('only changes the goal of the savings when nothing earns', () => {
    const goals = [goal('g1', false), goal('g2', false)];
    const moved = transferGoalFund(goals, [move('saving', 1000, TODAY)], 'g1', 'g2', TODAY);
    expect(moved.goals).toEqual(goals);
    expect(moved.transactions[0].goalId).toBe('g2');
  });
});

describe('saved data', () => {
  it('brings back the rate and the settled yield', () => {
    const saved = adjustGoalBalance(goal(), [], TODAY, money(100, 'BRL'));
    const data = parseAppData(JSON.parse(JSON.stringify({ version: 11, goals: [saved] })));
    expect(data.goals).toEqual([saved]);
  });

  it('opens data from before the yield without inventing any', () => {
    const data = parseAppData({ version: 10, goals: [{ id: 'g1', type: 'trip' }] });
    expect(data.goals).toEqual([{ id: 'g1', type: 'trip' }]);
  });
});
