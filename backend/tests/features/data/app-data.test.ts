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

  it('rejects something that is not an object', () => {
    expect(() => parseAppData('oi')).toThrow(DomainError);
  });

  it('rejects data from a newer version of the app', () => {
    expect(() => parseAppData({ version: APP_DATA_VERSION + 1 })).toThrow('versão mais nova');
  });
});
