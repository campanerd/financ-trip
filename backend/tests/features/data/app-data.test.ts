import { describe, expect, it } from 'vitest';
import {
  APP_DATA_VERSION,
  emptyAppData,
  MIGRATED_GOAL_ID,
  outdatedVersion,
  parseAppData,
} from '../../../src/features/data/app-data';
import { DomainError } from '../../../src/shared/domain-error';
import { dataFromVersion1 } from '../../fixtures/data-from-version-1';

describe('parseAppData', () => {
  it('starts without goals', () => {
    const data = emptyAppData();

    expect(data.version).toBe(APP_DATA_VERSION);
    expect(data.goals).toEqual([]);
    expect(data.mainGoalId).toBeUndefined();
  });

  it('turns data from the first version into a trip goal without losing anything', () => {
    const data = parseAppData(dataFromVersion1);

    expect(data.version).toBe(APP_DATA_VERSION);
    expect(data.goals).toEqual([{ id: MIGRATED_GOAL_ID, type: 'trip' }]);
    expect(data.settings).toEqual({
      displayCurrency: 'EUR',
      foreignCurrency: 'EUR',
      feePercent: 2,
    });
    expect(data.transactions).toHaveLength(1);
    expect(data.trip.months).toBe(8);
    expect(data.trip.monthlyCosts[0].name).toBe('Aluguel');
    expect(data.trip.oneOffCosts[0].amount.cents).toBe(80000);
    expect(data.trip.reserve).toEqual({ kind: 'percent', percent: 10 });
  });

  it('turns the single goal of older data into the first goal, with the plan of its type', () => {
    const data = parseAppData({
      version: 9,
      goal: { type: 'car' },
      assets: {
        car: {
          value: { cents: 8000000, currency: 'BRL' },
          payment: { kind: 'down', percent: 30 },
          deadline: '2027-12',
        },
        property: { value: { cents: 50000000, currency: 'BRL' } },
      },
    });

    expect(data.goals).toHaveLength(1);
    const [goal] = data.goals;
    expect(goal).toMatchObject({ id: MIGRATED_GOAL_ID, type: 'car' });
    if (goal.type === 'trip') throw new Error('expected a car');
    expect(goal.plan.value).toEqual({ cents: 8000000, currency: 'BRL' });
    expect(goal.plan.payment).toEqual({ kind: 'down', percent: 30 });
    expect(goal.plan.deadline).toBe('2027-12');
  });

  it('gives a name to the old "other" goal, since a free goal needs one', () => {
    const data = parseAppData({ version: 9, goal: { type: 'other' } });

    expect(data.goals[0]).toMatchObject({ type: 'other', name: 'Minha meta' });
  });

  it('uses the plan that car, property and other used to share', () => {
    const data = parseAppData({
      version: 5,
      goal: { type: 'property' },
      asset: {
        value: { cents: 8000000, currency: 'BRL' },
        reserve: { kind: 'percent', percent: 10 },
        confirmed: true,
      },
    });

    const [goal] = data.goals;
    if (goal.type === 'trip') throw new Error('expected a property');
    expect(goal.plan.value).toEqual({ cents: 8000000, currency: 'BRL' });
    expect(goal.plan.reserve).toEqual({ kind: 'percent', percent: 10 });
    expect(goal.plan.confirmed).toBe(true);
  });

  it('keeps a trip for data saved before the goal type could be left unchosen', () => {
    expect(parseAppData({ version: 6 }).goals).toEqual([{ id: MIGRATED_GOAL_ID, type: 'trip' }]);
    expect(parseAppData({ version: 9, goal: {} }).goals).toEqual([]);
  });

  it('puts everything saved before the goals list into the old goal', () => {
    const saving = {
      id: 's1',
      kind: 'saving',
      amount: { cents: 50000, currency: 'BRL' },
      date: '2026-11-10',
    };

    const data = parseAppData({ version: 9, goal: { type: 'trip' }, transactions: [saving] });
    expect(data.transactions[0].goalId).toBe(MIGRATED_GOAL_ID);

    // Sem meta, o dinheiro espera a primeira meta que a pessoa criar
    const noGoal = parseAppData({ version: 9, goal: {}, transactions: [saving] });
    expect(noGoal.transactions[0].goalId).toBeUndefined();
  });

  it('reads the goals list and the main goal', () => {
    const data = parseAppData({
      goals: [
        { id: 'a', type: 'trip' },
        { id: 'b', type: 'other', name: 'Fim de ano', plan: { deadline: '2026-12' } },
      ],
      mainGoalId: 'b',
    });

    expect(data.goals.map((goal) => goal.id)).toEqual(['a', 'b']);
    expect(data.mainGoalId).toBe('b');
  });

  it('drops a main goal that is not in the list', () => {
    expect(parseAppData({ goals: [], mainGoalId: 'gone' }).mainGoalId).toBeUndefined();
  });

  it('rejects an unknown goal type or two trips instead of silently changing them', () => {
    expect(() => parseAppData({ version: 9, goal: { type: 'boat' } })).toThrow(DomainError);
    expect(() => parseAppData({ goals: [{ id: 'a', type: 'boat' }] })).toThrow(DomainError);
    expect(() =>
      parseAppData({
        goals: [
          { id: 'a', type: 'trip' },
          { id: 'b', type: 'trip' },
        ],
      }),
    ).toThrow(DomainError);
  });

  it('reads installment purchases, and data from before them has none', () => {
    const purchase = {
      id: 'fridge',
      amount: { cents: 120000, currency: 'BRL' },
      count: 6,
      firstDate: '2026-12-15',
      description: 'Geladeira',
    };

    expect(parseAppData({ installmentPurchases: [purchase] }).installmentPurchases).toEqual([
      purchase,
    ]);
    expect(parseAppData({ version: 8 }).installmentPurchases).toEqual([]);
  });

  it('rejects a broken installment purchase instead of silently dropping it', () => {
    expect(() => parseAppData({ installmentPurchases: [{ id: 'x' }] })).toThrow(DomainError);
    expect(() => parseAppData({ installmentPurchases: 'x' })).toThrow(DomainError);
  });

  it('reads stored data', () => {
    const data = parseAppData({
      version: 1,
      settings: { displayCurrency: 'EUR', feePercent: 1 },
    });

    expect(data.settings).toEqual({
      displayCurrency: 'EUR',
      foreignCurrency: 'EUR',
      feePercent: 1,
    });
    expect(data.version).toBe(APP_DATA_VERSION);
  });

  it('accepts data without version or settings, filling in the defaults', () => {
    expect(parseAppData({})).toEqual(emptyAppData());
  });

  it('reads stored transactions', () => {
    const data = parseAppData({
      transactions: [
        {
          id: 't1',
          kind: 'income',
          amount: { cents: 1000, currency: 'BRL' },
          date: '2026-12-07',
          description: 'Freela',
        },
      ],
    });

    expect(data.transactions).toHaveLength(1);
    expect(data.transactions[0].description).toBe('Freela');
  });

  it('rejects a broken transaction instead of silently dropping it', () => {
    expect(() => parseAppData({ transactions: [{ id: 't1' }] })).toThrow(DomainError);
  });

  it('rejects something that is not an object', () => {
    expect(() => parseAppData('oi')).toThrow(DomainError);
  });

  it('rejects data from a newer version of the app', () => {
    expect(() => parseAppData({ version: APP_DATA_VERSION + 1 })).toThrow('versão mais nova');
  });
});

describe('outdatedVersion', () => {
  it('tells which older version the data came from', () => {
    expect(outdatedVersion({ version: 1 })).toBe(1);
  });

  it('is undefined when the data is already in the current format', () => {
    expect(outdatedVersion({ version: APP_DATA_VERSION })).toBeUndefined();
    expect(outdatedVersion({})).toBeUndefined();
    expect(outdatedVersion('oi')).toBeUndefined();
  });
});
