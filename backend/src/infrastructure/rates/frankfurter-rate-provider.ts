import type { Clock } from '../../shared/clock';
import { DomainError } from '../../shared/domain-error';
import type { ExchangeRate } from '../../features/rates/exchange-rate';
import type { FetchJson, RateProvider } from '../../features/rates/rate-provider';

const URL = 'https://api.frankfurter.dev/v1/latest?base=EUR&symbols=BRL';

// Cotação de referência do Banco Central Europeu (uma por dia útil). Serve de reserva.
export class FrankfurterRateProvider implements RateProvider {
  private readonly fetchJson: FetchJson;
  private readonly clock: Clock;

  constructor(fetchJson: FetchJson, clock: Clock) {
    this.fetchJson = fetchJson;
    this.clock = clock;
  }

  async getLatest(): Promise<ExchangeRate> {
    const body = await this.fetchJson(URL);
    const rate = Number((body as { rates?: { BRL?: unknown } } | null)?.rates?.BRL);
    if (!Number.isFinite(rate) || rate <= 0) {
      throw new DomainError('A Frankfurter devolveu uma cotação inválida.');
    }
    return {
      currency: 'EUR',
      toBrl: rate,
      fetchedAt: this.clock().toISOString(),
      source: 'Frankfurter (BCE)',
    };
  }
}
