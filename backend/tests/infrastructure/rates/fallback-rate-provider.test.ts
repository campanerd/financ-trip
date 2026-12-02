import { describe, expect, it } from 'vitest';
import type { ExchangeRate } from '../../../src/features/rates/exchange-rate';
import type { RateProvider } from '../../../src/features/rates/rate-provider';
import { FallbackRateProvider } from '../../../src/infrastructure/rates/fallback-rate-provider';
import { DomainError } from '../../../src/shared/domain-error';

const rate = (source: string): ExchangeRate => ({
  currency: 'EUR',
  toBrl: 6,
  fetchedAt: '2026-12-01T12:00:00.000Z',
  source,
});

const working = (source: string): RateProvider & { calls: number } => ({
  calls: 0,
  async getLatest() {
    this.calls++;
    return rate(source);
  },
});

const broken: RateProvider = {
  async getLatest() {
    throw new Error('fora do ar');
  },
};

describe('FallbackRateProvider', () => {
  it('uses the first provider when it works, without calling the others', async () => {
    const first = working('first');
    const second = working('second');

    const result = await new FallbackRateProvider([first, second]).getLatest('EUR');

    expect(result.source).toBe('first');
    expect(second.calls).toBe(0);
  });

  it('moves on to the next provider when one fails', async () => {
    const result = await new FallbackRateProvider([broken, working('second')]).getLatest('EUR');

    expect(result.source).toBe('second');
  });

  it('fails when every provider fails', async () => {
    await expect(new FallbackRateProvider([broken, broken]).getLatest('EUR')).rejects.toThrow(
      DomainError,
    );
  });
});
