import { type Currency, type Money, money } from '../../shared/money';
import { convert, type ExchangeRate } from './exchange-rate';

// Soma separada por moeda. Reais e euros só se juntam na hora de mostrar, com a cotação do momento.
export type Totals = Readonly<Record<Currency, number>>;

export const emptyTotals: Totals = { BRL: 0, EUR: 0 };

export function addToTotals(totals: Totals, value: Money, sign: 1 | -1 = 1): Totals {
  return { ...totals, [value.currency]: totals[value.currency] + sign * value.cents };
}

export function combineTotals(a: Totals, b: Totals, sign: 1 | -1 = 1): Totals {
  return { BRL: a.BRL + sign * b.BRL, EUR: a.EUR + sign * b.EUR };
}

export function sumMoney(values: readonly Money[]): Totals {
  return values.reduce((totals, value) => addToTotals(totals, value), emptyTotals);
}

export function isZeroTotals(totals: Totals): boolean {
  return totals.BRL === 0 && totals.EUR === 0;
}

// Tudo numa moeda só. Sem cotação, só dá para somar se não houver nada na outra moeda.
export function totalsIn(
  totals: Totals,
  target: Currency,
  rate: ExchangeRate | undefined,
  feePercent = 0,
): Money | undefined {
  const other: Currency = target === 'BRL' ? 'EUR' : 'BRL';
  if (totals[other] === 0) {
    return money(totals[target], target);
  }
  if (!rate) {
    return undefined;
  }
  const converted = convert(money(totals[other], other), target, rate, feePercent);
  return money(totals[target] + converted.cents, target);
}
