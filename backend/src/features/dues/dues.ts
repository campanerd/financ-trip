import { removeById } from '../../shared/collections';
import { DomainError } from '../../shared/domain-error';
import {
  dateInMonth,
  type IsoDate,
  isIsoDate,
  type YearMonth,
  yearMonthOf,
} from '../../shared/iso-date';
import type { Money } from '../../shared/money';
import { isRecord } from '../../shared/parse';
import type { Category } from '../ledger/category';
import { createTransaction, type Transaction } from '../ledger/transaction';
import { addToTotals, emptyTotals, type Totals } from '../rates/totals';
import type { DueKind, PlannedEntry } from './planned-entry';
import { occurrenceKey, occurrenceMonths, type RecurringItem } from './recurring-item';

// O que foi feito com uma ocorrência de conta fixa: adiada para outra data ou cancelada neste mês
export type RecurringOverride = {
  readonly postponedTo?: IsoDate;
  readonly skipped?: boolean;
};

export type DuesState = {
  readonly plannedEntries: readonly PlannedEntry[];
  readonly recurringItems: readonly RecurringItem[];
  readonly recurringOverrides: Readonly<Record<string, RecurringOverride>>;
};

// Visão única de "algo que deve acontecer": uma entrada prevista ou uma ocorrência de conta fixa
export type DueItem = {
  readonly key: string;
  readonly origin: 'planned' | 'recurring';
  readonly refId: string;
  readonly kind: DueKind;
  readonly amount: Money;
  readonly dueDate: IsoDate;
  readonly description: string;
  readonly category?: Category;
};

export const emptyDues: DuesState = {
  plannedEntries: [],
  recurringItems: [],
  recurringOverrides: {},
};

export function plannedKey(id: string): string {
  return `planned:${id}`;
}

// Tudo que ainda não foi confirmado nem cancelado, até o mês `until`
function openDues(
  state: DuesState,
  transactions: readonly Transaction[],
  until: YearMonth,
): DueItem[] {
  const confirmed = new Set(transactions.map((item) => item.sourceKey).filter(Boolean));
  const items: DueItem[] = state.plannedEntries.map((entry) => ({
    key: plannedKey(entry.id),
    origin: 'planned',
    refId: entry.id,
    kind: entry.kind,
    amount: entry.amount,
    dueDate: entry.dueDate,
    description: entry.description,
    ...(entry.category ? { category: entry.category } : {}),
  }));

  for (const item of state.recurringItems) {
    for (const month of occurrenceMonths(item, until)) {
      const key = occurrenceKey(item.id, month);
      const override = state.recurringOverrides[key];
      if (confirmed.has(key) || override?.skipped) {
        continue;
      }
      items.push({
        key,
        origin: 'recurring',
        refId: item.id,
        kind: item.kind,
        amount: item.amount,
        dueDate: override?.postponedTo ?? dateInMonth(month, item.dayOfMonth),
        description: item.description,
        ...(item.category ? { category: item.category } : {}),
      });
    }
  }

  return items.sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.description.localeCompare(b.description),
  );
}

// Venceu (data de hoje ou antes) e ainda não foi confirmado: aparece no Resumo pedindo confirmação
export function pendingDues(
  state: DuesState,
  transactions: readonly Transaction[],
  today: IsoDate,
): DueItem[] {
  return openDues(state, transactions, yearMonthOf(today)).filter((item) => item.dueDate <= today);
}

// O que está previsto para um mês (vencido ou não), para a lista da aba Mês
export function duesOfMonth(
  state: DuesState,
  transactions: readonly Transaction[],
  month: YearMonth,
): DueItem[] {
  return openDues(state, transactions, month).filter((item) => yearMonthOf(item.dueDate) === month);
}

export function expectedTotals(items: readonly DueItem[]): { income: Totals; expenses: Totals } {
  let income = emptyTotals;
  let expenses = emptyTotals;
  for (const item of items) {
    if (item.kind === 'income') {
      income = addToTotals(income, item.amount);
    } else {
      expenses = addToTotals(expenses, item.amount);
    }
  }
  return { income, expenses };
}

// "Sim, já recebi/paguei": vira lançamento. O valor pode ser corrigido (ex.: conta de luz variou).
export function confirmDue(
  state: DuesState,
  item: DueItem,
  transactionId: string,
  date: IsoDate,
  amount: Money = item.amount,
): { state: DuesState; transaction: Transaction } {
  const transaction = createTransaction({
    id: transactionId,
    kind: item.kind,
    amount,
    date,
    description: item.description,
    category: item.category,
    sourceKey: item.key,
  });
  if (item.origin === 'planned') {
    return {
      state: { ...state, plannedEntries: removeById(state.plannedEntries, item.refId) },
      transaction,
    };
  }
  return {
    state: { ...state, recurringOverrides: without(state.recurringOverrides, item.key) },
    transaction,
  };
}

// "Ainda não": muda a data esperada
export function postponeDue(state: DuesState, item: DueItem, newDate: IsoDate): DuesState {
  if (!isIsoDate(newDate)) {
    throw new DomainError('Escolha uma data válida.');
  }
  if (item.origin === 'planned') {
    return {
      ...state,
      plannedEntries: state.plannedEntries.map((entry) =>
        entry.id === item.refId ? { ...entry, dueDate: newDate } : entry,
      ),
    };
  }
  return {
    ...state,
    recurringOverrides: { ...state.recurringOverrides, [item.key]: { postponedTo: newDate } },
  };
}

// "Cancelar": a previsão some; a conta fixa só some neste mês
export function dismissDue(state: DuesState, item: DueItem): DuesState {
  if (item.origin === 'planned') {
    return { ...state, plannedEntries: removeById(state.plannedEntries, item.refId) };
  }
  return {
    ...state,
    recurringOverrides: { ...state.recurringOverrides, [item.key]: { skipped: true } },
  };
}

export function parseRecurringOverrides(raw: unknown): Record<string, RecurringOverride> {
  if (!isRecord(raw)) {
    return {};
  }
  const result: Record<string, RecurringOverride> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!isRecord(value)) {
      continue;
    }
    if (value.skipped === true) {
      result[key] = { skipped: true };
    } else if (isIsoDate(value.postponedTo)) {
      result[key] = { postponedTo: value.postponedTo };
    }
  }
  return result;
}

function without<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  const copy = { ...record };
  delete copy[key];
  return copy;
}
