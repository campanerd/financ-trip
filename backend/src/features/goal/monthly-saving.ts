import { monthsBetween, type YearMonth } from '../../shared/iso-date';
import { type Money, money } from '../../shared/money';
import type { FundGrowth } from './projection';

// Quanto guardar por mês para bater a meta até um mês combinado (ex.: o mês da ida da viagem)
export type MonthlySaving =
  // Quantos meses faltam, contando o atual e o do prazo, e quanto guardar em cada um
  | { readonly kind: 'save'; readonly months: number; readonly perMonth: Money }
  // O rendimento do que já está na caixinha basta para chegar lá
  | { readonly kind: 'covered'; readonly months: number }
  // O mês do prazo já passou e ainda falta dinheiro: não há como dividir
  | { readonly kind: 'late' };

// Com `growth`, conta o que a caixinha rende até o prazo: o saldo de hoje e cada mês guardado.
function centsPerMonth(missing: Money, months: number, growth?: FundGrowth): number {
  if (!growth || growth.monthly <= 1) {
    return Math.ceil(missing.cents / months);
  }
  const { monthly, saved } = growth;
  const goal = saved.cents + missing.cents;
  // O mês atual é o primeiro a guardar, então o saldo rende um mês a menos do que os meses contados
  const left = goal - saved.cents * monthly ** (months - 1);
  return Math.max(0, Math.ceil(left / ((monthly ** months - 1) / (monthly - 1))));
}

// Sem nada faltando não há o que guardar, então não devolve nada. O valor mensal sobe até o centavo
// seguinte, para que guardar essa quantia em todos os meses nunca deixe a meta um centavo abaixo.
export function monthlySaving(
  missing: Money,
  currentMonth: YearMonth,
  deadline: YearMonth,
  growth?: FundGrowth,
): MonthlySaving | undefined {
  if (missing.cents <= 0) {
    return undefined;
  }
  const months = monthsBetween(currentMonth, deadline) + 1;
  if (months < 1) {
    return { kind: 'late' };
  }
  const cents = centsPerMonth(missing, months, growth);
  return cents === 0
    ? { kind: 'covered', months }
    : { kind: 'save', months, perMonth: money(cents, missing.currency) };
}
