import type { ForeignCurrency } from '../../shared/money';
import type { ExchangeRate } from './exchange-rate';

// Quem busca a cotação mais recente de uma moeda em reais (uma API, um provedor falso nos testes...)
export interface RateProvider {
  getLatest(currency: ForeignCurrency): Promise<ExchangeRate>;
}

// Onde a cotação de cada moeda fica guardada entre uma abertura do app e outra
export interface RateCache {
  load(currency: ForeignCurrency): ExchangeRate | undefined;
  save(rate: ExchangeRate): void;
}

// Busca uma URL e devolve o JSON. O backend não conhece o `fetch` do navegador;
// o frontend entrega essa função pronta.
export type FetchJson = (url: string) => Promise<unknown>;
