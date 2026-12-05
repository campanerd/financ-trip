import { monthsBetween, type YearMonth } from '../../shared/iso-date';
import { type Money, money } from '../../shared/money';

// Quanto guardar por mês para bater a meta até um mês combinado (ex.: o mês da ida da viagem)
export type MonthlySaving =
  // Quantos meses faltam, contando o atual e o do prazo, e quanto guardar em cada um
  | { readonly kind: 'save'; readonly months: number; readonly perMonth: Money }
  // O mês do prazo já passou e ainda falta dinheiro: não há como dividir
  | { readonly kind: 'late' };

// Sem nada faltando não há o que guardar, então não devolve nada. O valor mensal sobe até o centavo
// seguinte, para que guardar essa quantia em todos os meses nunca deixe a meta um centavo abaixo.
export function monthlySaving(
  missing: Money,
  currentMonth: YearMonth,
  deadline: YearMonth,
): MonthlySaving | undefined {
  if (missing.cents <= 0) {
    return undefined;
  }
  const months = monthsBetween(currentMonth, deadline) + 1;
  if (months < 1) {
    return { kind: 'late' };
  }
  return {
    kind: 'save',
    months,
    perMonth: money(Math.ceil(missing.cents / months), missing.currency),
  };
}
