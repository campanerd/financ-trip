import { describe, expect, it } from 'vitest';
import { FrankfurterRateProvider } from '../../../src/infrastructure/rates/frankfurter-rate-provider';
import { DomainError } from '../../../src/shared/domain-error';

const NOW = new Date('2026-12-01T12:00:00.000Z');
const clock = () => NOW;

describe('FrankfurterRateProvider', () => {
  it('reads the BRL rate from the response', async () => {
    let requested = '';
    const provider = new FrankfurterRateProvider(async (url) => {
      requested = url;
      return { base: 'EUR', rates: { BRL: 6.0606 } };
    }, clock);

    expect(await provider.getLatest('EUR')).toEqual({
      currency: 'EUR',
      toBrl: 6.0606,
      fetchedAt: '2026-12-01T12:00:00.000Z',
      source: 'Frankfurter (BCE)',
    });
    expect(requested).toContain('base=EUR');
  });

  it('rejects a response without the BRL rate', async () => {
    const provider = new FrankfurterRateProvider(async () => ({ rates: {} }), clock);

    await expect(provider.getLatest('EUR')).rejects.toThrow(DomainError);
  });

  it('rejects a rate that is zero or negative', async () => {
    const provider = new FrankfurterRateProvider(async () => ({ rates: { BRL: 0 } }), clock);

    await expect(provider.getLatest('EUR')).rejects.toThrow(DomainError);
  });
});
