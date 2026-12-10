import { type Currency, type Money, money } from '../../shared/money';
import { canConvert, convert, type RateSource } from './exchange-rate';

// Soma separada por moeda: só aparecem as moedas que têm valor ({} é zero).
// Moedas diferentes só se juntam na hora de mostrar, com a cotação do momento.
export type Totals = Readonly<Partial<Record<Currency, number>>>;

export const emptyTotals: Totals = {};

// Quanto há numa moeda (zero quando ela não aparece)
export function amountIn(totals: Totals, currency: Currency): number {
  return totals[currency] ?? 0;
}

function entries(totals: Totals): [Currency, number][] {
  return Object.entries(totals) as [Currency, number][];
}

// Troca o valor de uma moeda; zero tira a moeda da soma
function withAmount(totals: Totals, currency: Currency, cents: number): Totals {
  const { [currency]: _removed, ...rest } = totals;
  return cents === 0 ? rest : { ...rest, [currency]: cents };
}

export function addToTotals(totals: Totals, value: Money, sign: 1 | -1 = 1): Totals {
  return withAmount(totals, value.currency, amountIn(totals, value.currency) + sign * value.cents);
}

export function combineTotals(a: Totals, b: Totals, sign: 1 | -1 = 1): Totals {
  return entries(b).reduce(
    (result, [currency, cents]) =>
      withAmount(result, currency, amountIn(result, currency) + sign * cents),
    a,
  );
}

// Cada moeda multiplicada pelo mesmo fator, arredondada em centavos (ex.: reserva de 10%)
export function scaleTotals(totals: Totals, factor: number): Totals {
  return entries(totals).reduce(
    (result, [currency, cents]) => withAmount(result, currency, Math.round(cents * factor)),
    emptyTotals,
  );
}

export function sumMoney(values: readonly Money[]): Totals {
  return values.reduce((totals, value) => addToTotals(totals, value), emptyTotals);
}

export function isZeroTotals(totals: Totals): boolean {
  return entries(totals).every(([, cents]) => cents === 0);
}

// Tudo numa moeda só. Sem as cotações de que precisa, só dá para somar o que já está nela.
export function totalsIn(
  totals: Totals,
  target: Currency,
  rate: RateSource | undefined,
  feePercent = 0,
): Money | undefined {
  let cents = amountIn(totals, target);
  for (const [currency, amount] of entries(totals)) {
    if (currency === target || amount === 0) {
      continue;
    }
    if (!rate || !canConvert(currency, target, rate)) {
      return undefined;
    }
    cents += convert(money(amount, currency), target, rate, feePercent).cents;
  }
  return money(cents, target);
}
