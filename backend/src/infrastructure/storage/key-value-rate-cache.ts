import type { ExchangeRate } from '../../features/rates/exchange-rate';
import type { RateCache } from '../../features/rates/rate-provider';
import { isCurrency, isRecord } from '../../shared/parse';
import type { KeyValueStore } from './key-value-store';

// Fica fora dos dados do usuário: não vai para o backup e não disputa a gravação com eles
const RATE_KEY = 'metatrip:rate';

export class KeyValueRateCache implements RateCache {
  private readonly store: KeyValueStore;

  constructor(store: KeyValueStore) {
    this.store = store;
  }

  load(): ExchangeRate | undefined {
    const text = this.store.getItem(RATE_KEY);
    if (text === null) {
      return undefined;
    }
    try {
      const raw: unknown = JSON.parse(text);
      if (!isRecord(raw) || typeof raw.fetchedAt !== 'string' || typeof raw.source !== 'string') {
        return undefined;
      }
      // Cotação guardada antes de existir mais de uma moeda: era sempre a do euro
      const currency = raw.currency ?? (raw.eurToBrl !== undefined ? 'EUR' : undefined);
      const toBrl = raw.toBrl ?? raw.eurToBrl;
      if (
        isCurrency(currency) &&
        currency !== 'BRL' &&
        typeof toBrl === 'number' &&
        Number.isFinite(toBrl) &&
        toBrl > 0
      ) {
        return { currency, toBrl, fetchedAt: raw.fetchedAt, source: raw.source };
      }
    } catch {
      // Cotação ilegível: é só buscar outra
    }
    return undefined;
  }

  save(rate: ExchangeRate): void {
    this.store.setItem(RATE_KEY, JSON.stringify(rate));
  }
}
