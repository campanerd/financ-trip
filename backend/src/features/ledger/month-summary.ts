import { type YearMonth, yearMonthOf } from '../../shared/iso-date';
import { addToTotals, combineTotals, emptyTotals, type Totals } from '../rates/totals';
import type { Category } from './category';
import type { Transaction } from './transaction';

export type MonthSummary = {
  readonly income: Totals;
  readonly expenses: Totals;
  // Guardado para a viagem com dinheiro do mês
  readonly saved: Totals;
  // O que sobrou: entradas - saídas - guardado
  readonly result: Totals;
};

// Lançamentos do mês, do mais recente para o mais antigo
export function transactionsOfMonth(list: readonly Transaction[], month: YearMonth): Transaction[] {
  return list
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => yearMonthOf(item.date) === month)
    .sort((a, b) => b.item.date.localeCompare(a.item.date) || b.index - a.index)
    .map(({ item }) => item);
}

export function summarizeMonth(list: readonly Transaction[], month: YearMonth): MonthSummary {
  return summarize(list.filter((item) => yearMonthOf(item.date) === month));
}

// Saldo disponível de todos os meses: o que entrou menos o que saiu e o que foi guardado
export function availableBalance(list: readonly Transaction[]): Totals {
  return summarize(list).result;
}

// Tudo que já foi para a caixinha da viagem (do mês ou de fora)
export function tripFund(list: readonly Transaction[]): Totals {
  return list
    .filter((item) => item.kind === 'saving')
    .reduce((totals, item) => addToTotals(totals, item.amount), emptyTotals);
}

function summarize(list: readonly Transaction[]): MonthSummary {
  let income = emptyTotals;
  let expenses = emptyTotals;
  let saved = emptyTotals;
  for (const item of list) {
    if (item.kind === 'income') {
      income = addToTotals(income, item.amount);
    } else if (item.kind === 'expense') {
      expenses = addToTotals(expenses, item.amount);
    } else if (!item.external) {
      saved = addToTotals(saved, item.amount);
    }
  }
  const result = combineTotals(combineTotals(income, expenses, -1), saved, -1);
  return { income, expenses, saved, result };
}

export type CategoryTotal = {
  // undefined = lançamentos sem categoria (os de antes das categorias existirem)
  readonly category: Category | undefined;
  readonly totals: Totals;
};

// Quanto entrou (ou saiu) no mês em cada categoria, na ordem em que aparecem; sem categoria por último
export function categoryTotals(
  list: readonly Transaction[],
  month: YearMonth,
  kind: 'income' | 'expense',
): CategoryTotal[] {
  const groups = new Map<Category | undefined, Totals>();
  for (const item of list) {
    if (item.kind === kind && yearMonthOf(item.date) === month) {
      groups.set(item.category, addToTotals(groups.get(item.category) ?? emptyTotals, item.amount));
    }
  }
  return [...groups]
    .map(([category, totals]) => ({ category, totals }))
    .sort((a, b) => Number(a.category === undefined) - Number(b.category === undefined));
}
