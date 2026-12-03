import type { Clock } from '../../shared/clock';
import {
  type AppData,
  emptyAppData,
  outdatedVersion,
  parseAppData,
} from '../../features/data/app-data';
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
  // Dados de uma versão anterior são atualizados, e a cópia do jeito que estavam também fica guardada.
  load(): AppData {
    const text = this.store.getItem(DATA_KEY);
    if (text === null) {
      return emptyAppData();
    }

    let raw: unknown;
    let data: AppData;
    try {
      raw = JSON.parse(text);
      data = parseAppData(raw);
    } catch {
      this.store.setItem(`metatrip:corrupt:${this.clock().toISOString()}`, text);
      return emptyAppData();
    }

    const previousVersion = outdatedVersion(raw);
    if (previousVersion !== undefined) {
      this.upgrade(text, previousVersion, data);
    }
    return data;
  }

  save(data: AppData): void {
    this.store.setItem(DATA_KEY, JSON.stringify(data));
  }

  // Se o app já guardou dados neste aparelho: o app só grava depois da primeira mudança, então
  // quem acabou de instalar ainda não tem nada guardado
  hasSavedData(): boolean {
    return this.store.getItem(DATA_KEY) !== null;
  }

  // Guarda uma cópia dos dados antigos (só a primeira, que é a original) e então grava os atualizados.
  // Se não der para guardar a cópia, os dados antigos continuam onde estavam e a atualização
  // é tentada de novo na próxima abertura; o app segue funcionando com os dados já lidos.
  private upgrade(text: string, previousVersion: number, data: AppData): void {
    const copyKey = `metatrip:data:v${previousVersion}`;
    try {
      if (this.store.getItem(copyKey) === null) {
        this.store.setItem(copyKey, text);
      }
      this.save(data);
    } catch {
      // Sem espaço ou sem permissão: segue com os dados na memória
    }
  }
}
