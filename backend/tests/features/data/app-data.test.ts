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
  it('starts with a trip goal and an empty asset plan', () => {
    const data = emptyAppData();

    expect(data.version).toBe(APP_DATA_VERSION);
    expect(data.goal).toEqual({ type: 'trip' });
    expect(data.asset.value).toBeUndefined();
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
    expect(data.asset).toEqual(emptyAppData().asset);
  });

  it('reads a stored goal and asset plan', () => {
    const data = parseAppData({
      goal: { type: 'car' },
      asset: {
        value: { cents: 8000000, currency: 'BRL' },
        payment: { kind: 'down', percent: 30 },
      },
    });

    expect(data.goal.type).toBe('car');
    expect(data.asset.value).toEqual({ cents: 8000000, currency: 'BRL' });
    expect(data.asset.payment).toEqual({ kind: 'down', percent: 30 });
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
