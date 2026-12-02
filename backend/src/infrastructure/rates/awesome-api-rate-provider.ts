import type { Clock } from '../../shared/clock';
import { DomainError } from '../../shared/domain-error';
import type { ExchangeRate } from '../../features/rates/exchange-rate';
import type { FetchJson, RateProvider } from '../../features/rates/rate-provider';

const URL = 'https://economia.awesomeapi.com.br/json/last/EUR-BRL';

// Cotação de mercado do euro. Usa o preço de venda (`ask`), que é o que se paga ao comprar euro.
export class AwesomeApiRateProvider implements RateProvider {
  private readonly fetchJson: FetchJson;
  private readonly clock: Clock;

  constructor(fetchJson: FetchJson, clock: Clock) {
    this.fetchJson = fetchJson;
    this.clock = clock;
  }

  async getLatest(): Promise<ExchangeRate> {
    const body = await this.fetchJson(URL);
    const ask = readAsk(body);
    if (!Number.isFinite(ask) || ask <= 0) {
      throw new DomainError('A AwesomeAPI devolveu uma cotação inválida.');
    }
    return {
      currency: 'EUR',
      toBrl: ask,
      fetchedAt: this.clock().toISOString(),
      source: 'AwesomeAPI',
    };
  }
}

// O JSON vem como { EURBRL: { ask: "6.0339", ... } }
function readAsk(body: unknown): number {
  const pair = (body as { EURBRL?: { ask?: unknown } } | null)?.EURBRL;
  return Number(pair?.ask);
}
