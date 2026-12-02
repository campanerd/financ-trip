import { DomainError } from '../../shared/domain-error';
import { addMonths, isYearMonth, monthsBetween, type YearMonth } from '../../shared/iso-date';
import type { Money } from '../../shared/money';
import { isRecord, readMoney, readNumber, readString } from '../../shared/parse';
import { type Category, checkCategory, describe, readCategory } from '../ledger/category';
import type { DueKind } from './planned-entry';

// Conta (ou entrada) que se repete todo mês no mesmo dia, ex.: internet dia 10.
// Cada mês gera uma ocorrência que precisa ser confirmada.
export type RecurringItem = {
  readonly id: string;
  readonly kind: DueKind;
  readonly amount: Money;
  readonly description: string;
  // Passa para o lançamento de cada mês confirmado
  readonly category?: Category;
  // 1 a 31; em meses mais curtos vira o último dia
  readonly dayOfMonth: number;
  readonly startMonth: YearMonth;
  // Sem fim: repete até ser apagada
  readonly endMonth?: YearMonth;
};

export type RecurringItemInput = {
  id: string;
  kind: DueKind;
  amount: Money;
  description?: string;
  category?: Category;
  dayOfMonth: number;
  startMonth: YearMonth;
  endMonth?: YearMonth;
};

export function createRecurringItem(input: RecurringItemInput): RecurringItem {
  if (!input.id) {
    throw new DomainError('A conta fixa precisa de um identificador.');
  }
  if (input.kind !== 'income' && input.kind !== 'expense') {
    throw new DomainError('Tipo de conta fixa inválido.');
  }
  if (input.amount.cents <= 0) {
    throw new DomainError('O valor precisa ser maior que zero.');
  }
  checkCategory(input.kind, input.category);
  if (!Number.isInteger(input.dayOfMonth) || input.dayOfMonth < 1 || input.dayOfMonth > 31) {
    throw new DomainError('O dia do mês deve ficar entre 1 e 31.');
  }
  if (!isYearMonth(input.startMonth)) {
    throw new DomainError('Mês de início inválido.');
  }
  if (input.endMonth !== undefined) {
    if (!isYearMonth(input.endMonth)) {
      throw new DomainError('Mês final inválido.');
    }
    if (monthsBetween(input.startMonth, input.endMonth) < 0) {
      throw new DomainError('O mês final não pode ser antes do mês de início.');
    }
  }
  return {
    id: input.id,
    kind: input.kind,
    amount: input.amount,
    description: describe(
      input.description,
      input.category,
      input.kind === 'income' ? 'Entrada fixa' : 'Conta fixa',
    ),
    ...(input.category ? { category: input.category } : {}),
    dayOfMonth: input.dayOfMonth,
    startMonth: input.startMonth,
    ...(input.endMonth ? { endMonth: input.endMonth } : {}),
  };
}

export function parseRecurringItem(raw: unknown): RecurringItem {
  if (!isRecord(raw)) {
    throw new DomainError('Conta fixa inválida.');
  }
  const kind = raw.kind as DueKind;
  return createRecurringItem({
    id: readString(raw.id, 'id'),
    kind,
    amount: readMoney(raw.amount, 'amount'),
    description: typeof raw.description === 'string' ? raw.description : '',
    category: readCategory(kind, raw.category),
    dayOfMonth: readNumber(raw.dayOfMonth, 'dayOfMonth'),
    startMonth: readString(raw.startMonth, 'startMonth'),
    endMonth: typeof raw.endMonth === 'string' ? raw.endMonth : undefined,
  });
}

// Chave de uma ocorrência; vai no lançamento confirmado para saber que aquele mês já foi pago
export function occurrenceKey(itemId: string, month: YearMonth): string {
  return `recurring:${itemId}:${month}`;
}

// Meses em que o item acontece, do início até `until` (ou até o fim, o que vier antes)
export function occurrenceMonths(item: RecurringItem, until: YearMonth): YearMonth[] {
  const last = item.endMonth && monthsBetween(item.endMonth, until) > 0 ? item.endMonth : until;
  const count = monthsBetween(item.startMonth, last) + 1;
  return Array.from({ length: Math.max(0, count) }, (_, index) =>
    addMonths(item.startMonth, index),
  );
}
