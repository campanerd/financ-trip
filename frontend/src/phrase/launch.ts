import {
  type IsoDate,
  money,
  phraseDate,
  type ReadItem,
  type TransactionKind,
} from '@financ-trip/backend';
import { categoryFor } from '../components/CategoryField';
import { newId } from '../id';
import {
  deletePlannedEntry,
  deleteTransaction,
  savePlannedEntry,
  saveTransaction,
} from '../state/store';

// Salvar no app o que o código leu da frase, e desfazer

export type Launched =
  | { readonly type: 'transaction'; readonly id: string }
  | { readonly type: 'planned'; readonly id: string };

const MAX_DESCRIPTION = 80;

// Passado ou hoje vira lançamento. Futuro vira previsão (guardar não tem previsão).
export function launchItem(item: ReadItem, kind: TransactionKind, todayDate: IsoDate): Launched {
  const id = newId();
  const date = phraseDate(item, todayDate);
  const amount = money(item.cents, 'BRL');
  const description = item.excerpt.slice(0, MAX_DESCRIPTION);
  const category = categoryFor(kind, item.category);

  if (item.when !== 'future') {
    saveTransaction({ id, kind, amount, date, description, category });
    return { type: 'transaction', id };
  }
  if (kind === 'saving' || kind === 'withdrawal') {
    throw new Error('Guardar no futuro não vira previsão. Lance quando for guardar.');
  }
  savePlannedEntry({ id, kind, amount, dueDate: date, description, category });
  return { type: 'planned', id };
}

export function undoLaunch(launched: Launched): void {
  if (launched.type === 'transaction') {
    deleteTransaction(launched.id);
  } else {
    deletePlannedEntry(launched.id);
  }
}
