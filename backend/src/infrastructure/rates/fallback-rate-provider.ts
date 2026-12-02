import { DomainError } from '../../shared/domain-error';
import type { ExchangeRate } from '../../features/rates/exchange-rate';
import type { RateProvider } from '../../features/rates/rate-provider';
import type { ForeignCurrency } from '../../shared/money';

// Tenta cada provedor em ordem e fica com o primeiro que responder
export class FallbackRateProvider implements RateProvider {
  private readonly providers: readonly RateProvider[];

  constructor(providers: readonly RateProvider[]) {
    this.providers = providers;
  }

  async getLatest(currency: ForeignCurrency): Promise<ExchangeRate> {
    for (const provider of this.providers) {
      try {
        return await provider.getLatest(currency);
      } catch {
        // Tenta o próximo provedor
      }
    }
    throw new DomainError('Nenhum provedor de cotação respondeu.');
  }
}
