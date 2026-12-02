import { type Clock } from '../../shared/clock';
import { DomainError } from '../../shared/domain-error';
import type { ForeignCurrency } from '../../shared/money';
import type { ExchangeRate } from './exchange-rate';
import type { RateCache, RateProvider } from './rate-provider';

// `stale` = true quando a internet falhou e foi usada a última cotação guardada
export type RateResult = {
  readonly rate: ExchangeRate;
  readonly stale: boolean;
};

const THIRTY_MINUTES = 30 * 60 * 1000;

export class RateService {
  private readonly provider: RateProvider;
  private readonly cache: RateCache;
  private readonly clock: Clock;
  private readonly maxAgeMs: number;

  constructor(provider: RateProvider, cache: RateCache, clock: Clock, maxAgeMs = THIRTY_MINUTES) {
    this.provider = provider;
    this.cache = cache;
    this.clock = clock;
    this.maxAgeMs = maxAgeMs;
  }

  // Usa a cotação guardada se ainda for recente; senão busca uma nova.
  // Sem internet, devolve a última guardada (marcada como `stale`).
  async getRate(options: { currency: ForeignCurrency; force?: boolean }): Promise<RateResult> {
    const cached = this.cache.load(options.currency);
    if (cached && !options.force && this.isFresh(cached)) {
      return { rate: cached, stale: false };
    }
    try {
      const fresh = await this.provider.getLatest(options.currency);
      this.cache.save(fresh);
      return { rate: fresh, stale: false };
    } catch {
      if (cached) {
        return { rate: cached, stale: true };
      }
      throw new DomainError('Não foi possível obter a cotação e não há nenhuma guardada.');
    }
  }

  private isFresh(rate: ExchangeRate): boolean {
    const age = this.clock().getTime() - Date.parse(rate.fetchedAt);
    return age >= 0 && age <= this.maxAgeMs;
  }
}
