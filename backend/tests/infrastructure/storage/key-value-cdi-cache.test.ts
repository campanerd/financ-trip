import { describe, expect, it } from 'vitest';
import type { CdiHistory } from '../../../src/features/rates/cdi';
import { KeyValueCdiCache } from '../../../src/infrastructure/storage/key-value-cdi-cache';
import { MemoryStore } from '../../../src/infrastructure/storage/key-value-store';

const history: CdiHistory = {
  since: '2026-01-01',
  points: [{ from: '2026-01-02', percent: 15 }],
  fetchedAt: '2026-12-01T12:00:00.000Z',
};

describe('KeyValueCdiCache', () => {
  it('gives back what it saved', () => {
    const cache = new KeyValueCdiCache(new MemoryStore());
    expect(cache.load()).toBeUndefined();
    cache.save(history);
    expect(cache.load()).toEqual(history);
  });

  it('ignores what it cannot read', () => {
    const store = new MemoryStore();
    const cache = new KeyValueCdiCache(store);
    for (const text of ['{', '{}', JSON.stringify({ ...history, points: [{ from: 'x' }] })]) {
      store.setItem('metatrip:cdi', text);
      expect(cache.load()).toBeUndefined();
    }
  });

  it('goes on when there is no space to save', () => {
    const store = new MemoryStore();
    store.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(() => new KeyValueCdiCache(store).save(history)).not.toThrow();
  });
});
