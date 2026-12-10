import { DomainError } from '../../shared/domain-error';
import { type IsoDate, isIsoDate } from '../../shared/iso-date';
import type { Money } from '../../shared/money';
import { isRecord, readMoney, readString } from '../../shared/parse';
import { type Category, checkCategory, describe, readCategory } from './category';

// income = entrada, expense = saída, saving = guardado (vai para a caixinha de uma meta),
// withdrawal = resgate (sai da caixinha de uma meta e volta para o saldo do mês)
export type TransactionKind = 'income' | 'expense' | 'saving' | 'withdrawal';

export type Transaction = {
  readonly id: string;
  readonly kind: TransactionKind;
  // Sempre positivo: é o tipo que diz se o dinheiro entra ou sai
  readonly amount: Money;
  readonly date: IsoDate;
  readonly description: string;
  // Só para entradas e saídas; lançamentos antigos ficam sem
  readonly category?: Category;
  // Só para `saving`: dinheiro que já estava guardado fora do mês (não sai do saldo)
  readonly external?: boolean;
  // Só para `saving` e `withdrawal`: a meta da caixinha. Sem ela, o dinheiro espera a primeira meta.
  readonly goalId?: string;
  // De onde veio quando nasce de uma confirmação (entrada prevista ou conta fixa)
  readonly sourceKey?: string;
};

export type TransactionInput = {
  id: string;
  kind: TransactionKind;
  amount: Money;
  date: IsoDate;
  description?: string;
  category?: Category;
  external?: boolean;
  goalId?: string;
  sourceKey?: string;
};

const kinds: readonly TransactionKind[] = ['income', 'expense', 'saving', 'withdrawal'];

// Lançamentos que mexem na caixinha de uma meta
export function movesGoalFund(kind: TransactionKind): kind is 'saving' | 'withdrawal' {
  return kind === 'saving' || kind === 'withdrawal';
}

const defaultDescriptions: Record<TransactionKind, string> = {
  income: 'Entrada',
  expense: 'Saída',
  saving: 'Guardado',
  withdrawal: 'Resgate',
};

export function createTransaction(input: TransactionInput): Transaction {
  if (!input.id) {
    throw new DomainError('O lançamento precisa de um identificador.');
  }
  if (!kinds.includes(input.kind)) {
    throw new DomainError('Tipo de lançamento inválido.');
  }
  if (input.amount.cents <= 0) {
    throw new DomainError('O valor precisa ser maior que zero.');
  }
  if (!isIsoDate(input.date)) {
    throw new DomainError('Data inválida.');
  }
  checkCategory(input.kind, input.category);
  const description = describe(input.description, input.category, defaultDescriptions[input.kind]);
  return {
    id: input.id,
    kind: input.kind,
    amount: input.amount,
    date: input.date,
    description,
    ...(input.category ? { category: input.category } : {}),
    ...(input.kind === 'saving' && input.external ? { external: true } : {}),
    ...(movesGoalFund(input.kind) && input.goalId ? { goalId: input.goalId } : {}),
    ...(input.sourceKey ? { sourceKey: input.sourceKey } : {}),
  };
}

export function parseTransaction(raw: unknown): Transaction {
  if (!isRecord(raw)) {
    throw new DomainError('Lançamento inválido.');
  }
  const kind = raw.kind as TransactionKind;
  return createTransaction({
    id: readString(raw.id, 'id'),
    kind,
    amount: readMoney(raw.amount, 'amount'),
    date: readString(raw.date, 'date'),
    description: typeof raw.description === 'string' ? raw.description : '',
    category: readCategory(kind, raw.category),
    external: raw.external === true,
    goalId: typeof raw.goalId === 'string' ? raw.goalId : undefined,
    sourceKey: typeof raw.sourceKey === 'string' ? raw.sourceKey : undefined,
  });
}

// Inclui um lançamento novo ou troca o que tem o mesmo id
export function upsertTransaction(
  list: readonly Transaction[],
  transaction: Transaction,
): Transaction[] {
  const exists = list.some((item) => item.id === transaction.id);
  return exists
    ? list.map((item) => (item.id === transaction.id ? transaction : item))
    : [...list, transaction];
}

export function removeTransaction(list: readonly Transaction[], id: string): Transaction[] {
  return list.filter((item) => item.id !== id);
}
