import type { ExchangeRate } from '../../features/rates/exchange-rate';
import type { RateCache } from '../../features/rates/rate-provider';
import { isRecord } from '../../shared/parse';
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
      if (
        isRecord(raw) &&
        typeof raw.eurToBrl === 'number' &&
        raw.eurToBrl > 0 &&
        typeof raw.fetchedAt === 'string' &&
        typeof raw.source === 'string'
      ) {
        return { eurToBrl: raw.eurToBrl, fetchedAt: raw.fetchedAt, source: raw.source };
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
