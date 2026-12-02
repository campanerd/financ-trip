import { describe, expect, it } from 'vitest';
import type { ExchangeRate } from '../../../src/features/rates/exchange-rate';
import type { RateCache, RateProvider } from '../../../src/features/rates/rate-provider';
import { RateService } from '../../../src/features/rates/rate-service';
import { DomainError } from '../../../src/shared/domain-error';

const NOW = new Date('2026-12-01T12:00:00.000Z');
const clock = () => NOW;

const rateAt = (iso: string, toBrl = 6): ExchangeRate => ({
  currency: 'EUR',
  toBrl,
  fetchedAt: iso,
  source: 'test',
});

class MemoryCache implements RateCache {
  value: ExchangeRate | undefined;

  constructor(value?: ExchangeRate) {
    this.value = value;
  }

  load() {
    return this.value;
  }

  save(rate: ExchangeRate) {
    this.value = rate;
  }
}

class FakeProvider implements RateProvider {
  calls = 0;
  private readonly rate: ExchangeRate | undefined;

  // Sem cotação, o provedor "fica sem internet" e falha
  constructor(rate?: ExchangeRate) {
    this.rate = rate;
  }

  async getLatest(): Promise<ExchangeRate> {
    this.calls++;
    if (!this.rate) {
      throw new Error('sem internet');
    }
    return this.rate;
  }
}

describe('RateService', () => {
  it('fetches and caches the rate when nothing is stored', async () => {
    const fresh = rateAt(NOW.toISOString(), 6.1);
    const cache = new MemoryCache();
    const service = new RateService(new FakeProvider(fresh), cache, clock);

    const result = await service.getRate({ currency: 'EUR' });

    expect(result).toEqual({ rate: fresh, stale: false });
    expect(cache.value).toEqual(fresh);
  });

  it('uses the stored rate while it is recent, without calling the provider', async () => {
    const cached = rateAt('2026-12-01T11:50:00.000Z');
    const provider = new FakeProvider(rateAt(NOW.toISOString(), 7));
    const service = new RateService(provider, new MemoryCache(cached), clock);

    const result = await service.getRate({ currency: 'EUR' });

    expect(result).toEqual({ rate: cached, stale: false });
    expect(provider.calls).toBe(0);
  });

  it('fetches again when the stored rate is older than the limit', async () => {
    const fresh = rateAt(NOW.toISOString(), 7);
    const service = new RateService(
      new FakeProvider(fresh),
      new MemoryCache(rateAt('2026-12-01T10:00:00.000Z')),
      clock,
    );

    expect((await service.getRate({ currency: 'EUR' })).rate).toEqual(fresh);
  });

  it('fetches again when forced, even if the stored rate is recent', async () => {
    const fresh = rateAt(NOW.toISOString(), 7);
    const provider = new FakeProvider(fresh);
    const service = new RateService(
      provider,
      new MemoryCache(rateAt('2026-12-01T11:59:00.000Z')),
      clock,
    );

    const result = await service.getRate({ currency: 'EUR', force: true });

    expect(result.rate).toEqual(fresh);
    expect(provider.calls).toBe(1);
  });

  it('falls back to the stored rate, marked as stale, when the provider fails', async () => {
    const cached = rateAt('2026-11-20T10:00:00.000Z');
    const service = new RateService(new FakeProvider(), new MemoryCache(cached), clock);

    expect(await service.getRate({ currency: 'EUR' })).toEqual({ rate: cached, stale: true });
  });

  it('fails when the provider fails and nothing is stored', async () => {
    const service = new RateService(new FakeProvider(), new MemoryCache(), clock);

    await expect(service.getRate({ currency: 'EUR' })).rejects.toThrow(DomainError);
  });

  it('asks the provider and the cache for the chosen currency', async () => {
    const asked: string[] = [];
    const provider: RateProvider = {
      async getLatest(currency) {
        asked.push(`provider:${currency}`);
        return rateAt(NOW.toISOString());
      },
    };
    const cache: RateCache = {
      load(currency) {
        asked.push(`cache:${currency}`);
        return undefined;
      },
      save() {},
    };

    await new RateService(provider, cache, clock).getRate({ currency: 'EUR' });

    expect(asked).toEqual(['cache:EUR', 'provider:EUR']);
  });
});
