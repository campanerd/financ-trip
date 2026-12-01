import { describe, expect, it } from 'vitest';
import { KeyValueRateCache } from '../../../src/infrastructure/storage/key-value-rate-cache';
import { MemoryStore } from '../../../src/infrastructure/storage/key-value-store';

const rate = { eurToBrl: 6.03, fetchedAt: '2026-12-01T12:00:00.000Z', source: 'AwesomeAPI' };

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

    store.setItem('metatrip:rate', JSON.stringify({ ...rate, eurToBrl: -1 }));
    expect(cache.load()).toBeUndefined();
  });
});
