import { describe, expect, it } from 'vitest';
import { APP_DATA_VERSION, emptyAppData, parseAppData } from '../../../src/features/data/app-data';
import { DomainError } from '../../../src/shared/domain-error';

describe('parseAppData', () => {
  it('reads stored data', () => {
    const data = parseAppData({
      version: 1,
      settings: { displayCurrency: 'EUR', feePercent: 1 },
    });

    expect(data.settings).toEqual({ displayCurrency: 'EUR', feePercent: 1 });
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
