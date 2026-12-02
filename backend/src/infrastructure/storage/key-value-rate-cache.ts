import type { ExchangeRate } from '../../features/rates/exchange-rate';
import type { RateCache } from '../../features/rates/rate-provider';
import type { ForeignCurrency } from '../../shared/money';
import { isRecord } from '../../shared/parse';
import type { KeyValueStore } from './key-value-store';

// Fica fora dos dados do usuário: não vai para o backup e não disputa a gravação com eles.
// Uma chave por moeda; a chave sem moeda é a do euro, de antes de existirem outras moedas.
const rateKey = (currency: ForeignCurrency) => `metatrip:rate:${currency}`;
const LEGACY_EURO_KEY = 'metatrip:rate';

export class KeyValueRateCache implements RateCache {
  private readonly store: KeyValueStore;

  constructor(store: KeyValueStore) {
    this.store = store;
  }

  load(currency: ForeignCurrency): ExchangeRate | undefined {
    const text =
      this.store.getItem(rateKey(currency)) ??
      (currency === 'EUR' ? this.store.getItem(LEGACY_EURO_KEY) : null);
    if (text === null) {
      return undefined;
    }
    try {
      const raw: unknown = JSON.parse(text);
      if (!isRecord(raw) || typeof raw.fetchedAt !== 'string' || typeof raw.source !== 'string') {
        return undefined;
      }
      // A cotação guardada no formato antigo (`eurToBrl`) era sempre a do euro
      const savedCurrency = raw.currency ?? (raw.eurToBrl !== undefined ? 'EUR' : undefined);
      const toBrl = raw.toBrl ?? raw.eurToBrl;
      if (
        savedCurrency === currency &&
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
    this.store.setItem(rateKey(rate.currency), JSON.stringify(rate));
  }
}
