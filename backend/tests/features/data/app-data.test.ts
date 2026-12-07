import { describe, expect, it } from 'vitest';
import {
  APP_DATA_VERSION,
  emptyAppData,
  outdatedVersion,
  parseAppData,
} from '../../../src/features/data/app-data';
import { DomainError } from '../../../src/shared/domain-error';
import { dataFromVersion1 } from '../../fixtures/data-from-version-1';

describe('parseAppData', () => {
  it('starts without a goal type and with an empty plan for each asset type', () => {
    const data = emptyAppData();

    expect(data.version).toBe(APP_DATA_VERSION);
    expect(data.goal).toEqual({});
    expect(data.assets.car.value).toBeUndefined();
    expect(data.assets.property.value).toBeUndefined();
    expect(data.assets.other.value).toBeUndefined();
  });

  it('turns data from the first version into a trip goal without losing anything', () => {
    const data = parseAppData(dataFromVersion1);

    expect(data.version).toBe(APP_DATA_VERSION);
    expect(data.goal).toEqual({ type: 'trip' });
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
    expect(data.assets).toEqual(emptyAppData().assets);
  });

  it('reads a stored goal and a plan for each asset type', () => {
    const data = parseAppData({
      goal: { type: 'car' },
      assets: {
        car: {
          value: { cents: 8000000, currency: 'BRL' },
          payment: { kind: 'down', percent: 30 },
        },
        property: { value: { cents: 50000000, currency: 'BRL' } },
      },
    });

    expect(data.goal.type).toBe('car');
    expect(data.assets.car.value).toEqual({ cents: 8000000, currency: 'BRL' });
    expect(data.assets.car.payment).toEqual({ kind: 'down', percent: 30 });
    expect(data.assets.property.value).toEqual({ cents: 50000000, currency: 'BRL' });
    expect(data.assets.other.value).toBeUndefined();
  });

  it('copies the plan that car, property and other used to share into each of them', () => {
    const data = parseAppData({
      version: 5,
      goal: { type: 'property' },
      asset: {
        value: { cents: 8000000, currency: 'BRL' },
        reserve: { kind: 'percent', percent: 10 },
        confirmed: true,
      },
    });

    for (const plan of [data.assets.car, data.assets.property, data.assets.other]) {
      expect(plan.value).toEqual({ cents: 8000000, currency: 'BRL' });
      expect(plan.reserve).toEqual({ kind: 'percent', percent: 10 });
      expect(plan.confirmed).toBe(true);
    }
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

  it('keeps every plan of data saved before the asset deadline, with no deadline', () => {
    const data = parseAppData({
      version: 7,
      goal: { type: 'car' },
      assets: { car: { value: { cents: 5000000, currency: 'BRL' } } },
    });

    expect(data.assets.car.value).toEqual({ cents: 5000000, currency: 'BRL' });
    expect(data.assets.car.deadline).toBeUndefined();
    expect(data.version).toBe(APP_DATA_VERSION);
  });

  it('reads the deadline of each asset plan apart from the others', () => {
    const data = parseAppData({
      goal: { type: 'car' },
      assets: { car: { deadline: '2027-12' }, property: { deadline: '2030-06' } },
    });

    expect(data.assets.car.deadline).toBe('2027-12');
    expect(data.assets.property.deadline).toBe('2030-06');
    expect(data.assets.other.deadline).toBeUndefined();
  });

  it('keeps a trip for data saved before the goal type could be left unchosen', () => {
    expect(parseAppData({ version: 6 }).goal).toEqual({ type: 'trip' });
    expect(parseAppData({ version: 6, goal: { type: 'car' } }).goal).toEqual({ type: 'car' });
  });

  it('keeps the goal without a type once the type can be left unchosen', () => {
    expect(parseAppData({ version: APP_DATA_VERSION, goal: {} }).goal).toEqual({});
  });

  it('rejects an unknown goal type instead of silently changing it', () => {
    expect(() => parseAppData({ goal: { type: 'boat' } })).toThrow(DomainError);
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
