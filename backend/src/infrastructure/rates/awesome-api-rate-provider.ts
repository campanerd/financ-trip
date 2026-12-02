import type { Clock } from '../../shared/clock';
import { DomainError } from '../../shared/domain-error';
import type { ExchangeRate } from '../../features/rates/exchange-rate';
import type { FetchJson, RateProvider } from '../../features/rates/rate-provider';
import type { ForeignCurrency } from '../../shared/money';

const BASE_URL = 'https://economia.awesomeapi.com.br/json/last/';

// Cotação de mercado da moeda. Usa o preço de venda (`ask`), que é o que se paga ao comprar a moeda.
export class AwesomeApiRateProvider implements RateProvider {
  private readonly fetchJson: FetchJson;
  private readonly clock: Clock;

  constructor(fetchJson: FetchJson, clock: Clock) {
    this.fetchJson = fetchJson;
    this.clock = clock;
  }

  async getLatest(currency: ForeignCurrency): Promise<ExchangeRate> {
    const body = await this.fetchJson(`${BASE_URL}${currency}-BRL`);
    const ask = readAsk(body, currency);
    if (!Number.isFinite(ask) || ask <= 0) {
      throw new DomainError('A AwesomeAPI devolveu uma cotação inválida.');
    }
    return {
      currency,
      toBrl: ask,
      fetchedAt: this.clock().toISOString(),
      source: 'AwesomeAPI',
    };
  }
}

// O JSON vem como { EURBRL: { ask: "6.0339", ... } } (USDBRL para o dólar, e assim por diante)
function readAsk(body: unknown, currency: ForeignCurrency): number {
  const pairs = body as Record<string, { ask?: unknown } | undefined> | null;
  return Number(pairs?.[`${currency}BRL`]?.ask);
}
