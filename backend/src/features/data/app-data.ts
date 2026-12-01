import { DomainError } from '../../shared/domain-error';
import { isRecord, readArray } from '../../shared/parse';
import { parseTransaction, type Transaction } from '../ledger/transaction';
import { defaultSettings, parseSettings, type Settings } from '../settings/settings';

// Versão do formato salvo. Sobe só quando um campo muda de significado;
// campos novos entram com valor padrão e não precisam de versão nova.
export const APP_DATA_VERSION = 1;

// Tudo que o usuário cadastra fica aqui. É o que vai para o backup.
export type AppData = {
  readonly version: number;
  readonly settings: Settings;
  readonly transactions: readonly Transaction[];
};

export function emptyAppData(): AppData {
  return { version: APP_DATA_VERSION, settings: defaultSettings, transactions: [] };
}

export function parseAppData(raw: unknown): AppData {
  if (!isRecord(raw)) {
    throw new DomainError('Os dados não estão no formato do MetaTrip.');
  }
  const version = raw.version ?? APP_DATA_VERSION;
  if (typeof version !== 'number' || version > APP_DATA_VERSION) {
    throw new DomainError('Os dados são de uma versão mais nova do MetaTrip. Atualize o app.');
  }
  return {
    version: APP_DATA_VERSION,
    settings: parseSettings(raw.settings),
    transactions: readArray(raw.transactions, 'transactions').map(parseTransaction),
  };
}
