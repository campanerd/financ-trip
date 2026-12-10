import { type YearMonth, yearMonthOf } from '../../shared/iso-date';
import { addToTotals, combineTotals, emptyTotals, type Totals } from '../rates/totals';
import type { Category } from './category';
import { movesGoalFund, type Transaction } from './transaction';

export type MonthSummary = {
  readonly income: Totals;
  readonly expenses: Totals;
  // Guardado nas caixinhas com dinheiro do mês, menos o que foi resgatado delas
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

// O que está na caixinha de uma meta: o que foi guardado nela (do mês ou de fora), menos os resgates
export function goalFund(list: readonly Transaction[], goalId: string): Totals {
  return list
    .filter((item) => movesGoalFund(item.kind) && item.goalId === goalId)
    .reduce(
      (totals, item) => addToTotals(totals, item.amount, item.kind === 'withdrawal' ? -1 : 1),
      emptyTotals,
    );
}

// Dinheiro guardado antes de existir uma meta vai para a primeira que a pessoa criar
export function claimUnassignedSavings(
  list: readonly Transaction[],
  goalId: string,
): Transaction[] {
  return list.map((item) =>
    movesGoalFund(item.kind) && item.goalId === undefined ? { ...item, goalId } : item,
  );
}

// Passa a caixinha de uma meta para outra: os "guardar" e resgates dela mudam de meta
export function moveGoalFund(
  list: readonly Transaction[],
  fromGoalId: string,
  toGoalId: string,
): Transaction[] {
  return list.map((item) =>
    movesGoalFund(item.kind) && item.goalId === fromGoalId ? { ...item, goalId: toGoalId } : item,
  );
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
    } else if (item.kind === 'withdrawal') {
      // O resgate volta para o saldo: conta como guardar menos no mês
      saved = addToTotals(saved, item.amount, -1);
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
