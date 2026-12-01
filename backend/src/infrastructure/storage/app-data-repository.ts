import type { Clock } from '../../shared/clock';
import { type AppData, emptyAppData, parseAppData } from '../../features/data/app-data';
import type { KeyValueStore } from './key-value-store';

const DATA_KEY = 'metatrip:data';

export class AppDataRepository {
  private readonly store: KeyValueStore;
  private readonly clock: Clock;

  constructor(store: KeyValueStore, clock: Clock) {
    this.store = store;
    this.clock = clock;
  }

  // Primeira abertura: dados vazios. Dados ilegíveis nunca são descartados:
  // uma cópia fica guardada em outra chave antes de começar do zero.
  load(): AppData {
    const text = this.store.getItem(DATA_KEY);
    if (text === null) {
      return emptyAppData();
    }
    try {
      return parseAppData(JSON.parse(text));
    } catch {
      this.store.setItem(`metatrip:corrupt:${this.clock().toISOString()}`, text);
      return emptyAppData();
    }
  }

  save(data: AppData): void {
    this.store.setItem(DATA_KEY, JSON.stringify(data));
  }
}
