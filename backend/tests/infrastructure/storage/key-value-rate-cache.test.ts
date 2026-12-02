import { describe, expect, it } from 'vitest';
import type { ExchangeRate } from '../../../src/features/rates/exchange-rate';
import { KeyValueRateCache } from '../../../src/infrastructure/storage/key-value-rate-cache';
import { MemoryStore } from '../../../src/infrastructure/storage/key-value-store';

const rate: ExchangeRate = {
  currency: 'EUR',
  toBrl: 6.03,
  fetchedAt: '2026-12-01T12:00:00.000Z',
  source: 'AwesomeAPI',
};

describe('KeyValueRateCache', () => {
  it('has nothing before the first save', () => {
    expect(new KeyValueRateCache(new MemoryStore()).load()).toBeUndefined();
  });

  it('loads the saved rate', () => {
    const store = new MemoryStore();
    new KeyValueRateCache(store).save(rate);

    expect(new KeyValueRateCache(store).load()).toEqual(rate);
  });

  it('ignores an unreadable or invalid rate', () => {
    const store = new MemoryStore();
    const cache = new KeyValueRateCache(store);

    store.setItem('metatrip:rate', '{quebrado');
    expect(cache.load()).toBeUndefined();

    store.setItem('metatrip:rate', JSON.stringify({ ...rate, toBrl: -1 }));
    expect(cache.load()).toBeUndefined();
  });

  it('reads a euro rate saved before there were other currencies', () => {
    const store = new MemoryStore();
    store.setItem(
      'metatrip:rate',
      JSON.stringify({ eurToBrl: 6.03, fetchedAt: rate.fetchedAt, source: 'AwesomeAPI' }),
    );

    expect(new KeyValueRateCache(store).load()).toEqual(rate);
  });
});
