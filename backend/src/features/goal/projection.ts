import { addMonths, monthsBetween, type YearMonth, yearMonthOf } from '../../shared/iso-date';
import { type Money, money } from '../../shared/money';
import type { Transaction } from '../ledger/transaction';
import { addToTotals, emptyTotals, type Totals } from '../rates/totals';

// Projeção por data: guardando um valor por mês, em que mês a meta é batida

// O que a pessoa guardou nos meses completos, para tirar a média
export type SavingHistory = {
  readonly saved: Totals;
  // Quantos meses entraram na conta, contando os que não tiveram nada guardado
  readonly months: number;
};

// Média dos meses: vai do mês do primeiro "guardar" até o mês passado. O mês atual fica de fora
// porque está pela metade, a não ser que seja o único. O dinheiro que a pessoa já tinha guardado
// (externo) não entra: não é hábito mensal. Resgates contam como guardar menos. Com `goalId`, só
// a caixinha dessa meta. Sem nada guardado ainda, não há média.
export function savingHistory(
  list: readonly Transaction[],
  currentMonth: YearMonth,
  goalId?: string,
): SavingHistory | undefined {
  const moves = list
    .filter((item) => goalId === undefined || item.goalId === goalId)
    .filter((item) => (item.kind === 'saving' && !item.external) || item.kind === 'withdrawal')
    .map((item) => ({ item, month: yearMonthOf(item.date) }))
    .filter(({ month }) => month <= currentMonth);
  const savings = moves.filter(({ item }) => item.kind === 'saving');
  if (savings.length === 0) {
    return undefined;
  }

  const first = savings.reduce(
    (earliest, { month }) => (month < earliest ? month : earliest),
    currentMonth,
  );
  const onlyThisMonth = first === currentMonth;
  const months = onlyThisMonth ? 1 : monthsBetween(first, currentMonth);
  const saved = moves
    .filter(({ month }) => onlyThisMonth || month < currentMonth)
    .reduce(
      (totals, { item }) => addToTotals(totals, item.amount, item.kind === 'withdrawal' ? -1 : 1),
      emptyTotals,
    );
  return { saved, months };
}

// A média por mês, no centavo mais próximo
export function averageSaving(saved: Money, months: number): Money {
  return money(Math.round(saved.cents / months), saved.currency);
}

// Acima disso (50 anos) a data já não diz nada útil
export const MAX_PROJECTED_MONTHS = 600;

export type Projection =
  // Nada faltando
  | { readonly kind: 'reached' }
  // Guardar zero por mês: a meta nunca é batida
  | { readonly kind: 'stalled' }
  // Com esse valor levaria mais de 50 anos
  | { readonly kind: 'too-far' }
  | {
      readonly kind: 'on';
      // Quantos meses guardando, contando o atual
      readonly months: number;
      readonly month: YearMonth;
      // Só com prazo (mês da ida): meses de folga (positivo), no mesmo mês (0) ou de atraso (negativo)
      readonly monthsBeforeDeadline?: number;
    };

// Guardando `perMonth` desde este mês (o atual conta como o primeiro), quando o que falta é juntado
export function projectGoal(
  missing: Money,
  perMonth: Money,
  currentMonth: YearMonth,
  deadline?: YearMonth,
): Projection {
  if (missing.cents <= 0) {
    return { kind: 'reached' };
  }
  if (perMonth.cents <= 0) {
    return { kind: 'stalled' };
  }
  const months = Math.ceil(missing.cents / perMonth.cents);
  if (months > MAX_PROJECTED_MONTHS) {
    return { kind: 'too-far' };
  }
  const month = addMonths(currentMonth, months - 1);
  return {
    kind: 'on',
    months,
    month,
    ...(deadline ? { monthsBeforeDeadline: monthsBetween(month, deadline) } : {}),
  };
}
