import { describe, expect, it } from 'vitest';
import { AwesomeApiRateProvider } from '../../../src/infrastructure/rates/awesome-api-rate-provider';
import { DomainError } from '../../../src/shared/domain-error';

const NOW = new Date('2026-12-01T12:00:00.000Z');
const clock = () => NOW;

describe('AwesomeApiRateProvider', () => {
  it('reads the ask price from the response', async () => {
    let requested = '';
    const provider = new AwesomeApiRateProvider(async (url) => {
      requested = url;
      return { EURBRL: { bid: '6.0319', ask: '6.0339' } };
    }, clock);

    const rate = await provider.getLatest('EUR');

    expect(rate).toEqual({
      currency: 'EUR',
      toBrl: 6.0339,
      fetchedAt: '2026-12-01T12:00:00.000Z',
      source: 'AwesomeAPI',
    });
    expect(requested).toContain('EUR-BRL');
  });

  it('asks for the chosen currency and reads its own pair', async () => {
    let requested = '';
    const provider = new AwesomeApiRateProvider(async (url) => {
      requested = url;
      return { USDBRL: { ask: '5.4012' } };
    }, clock);

    const rate = await provider.getLatest('USD');

    expect(requested).toContain('USD-BRL');
    expect(rate).toMatchObject({ currency: 'USD', toBrl: 5.4012 });
  });

  it('rejects a response without a valid price', async () => {
    const provider = new AwesomeApiRateProvider(async () => ({ EURBRL: { ask: 'abc' } }), clock);

    await expect(provider.getLatest('EUR')).rejects.toThrow(DomainError);
  });

  it('rejects an empty response', async () => {
    const provider = new AwesomeApiRateProvider(async () => null, clock);

    await expect(provider.getLatest('EUR')).rejects.toThrow(DomainError);
  });

  it('lets network errors through', async () => {
    const provider = new AwesomeApiRateProvider(async () => {
      throw new Error('sem internet');
    }, clock);

    await expect(provider.getLatest('EUR')).rejects.toThrow('sem internet');
  });
});
