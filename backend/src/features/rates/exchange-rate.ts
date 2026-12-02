import { DomainError } from '../../shared/domain-error';
import { type Currency, type ForeignCurrency, type Money, money } from '../../shared/money';

// Cotação de uma moeda de fora em reais (quantos reais custa 1 euro, 1 dólar...)
export type ExchangeRate = {
  readonly currency: ForeignCurrency;
  readonly toBrl: number;
  // Quando a cotação foi buscada (data e hora ISO)
  readonly fetchedAt: string;
  // De onde veio (ex.: AwesomeAPI)
  readonly source: string;
};

// Cotação com a taxa embutida (IOF, corretora, Wise): é o que de fato se paga pela moeda.
// A mesma cotação efetiva vale nos dois sentidos, então converter e voltar nunca "ganha" dinheiro.
export function effectiveRate(rate: ExchangeRate, feePercent: number): number {
  if (!Number.isFinite(feePercent) || feePercent < 0) {
    throw new DomainError('A taxa de câmbio deve ser um percentual igual ou maior que zero.');
  }
  return rate.toBrl * (1 + feePercent / 100);
}

// Converte entre o real e a moeda da cotação; outros pares não têm cotação aqui
export function convert(value: Money, target: Currency, rate: ExchangeRate, feePercent = 0): Money {
  if (value.currency === target) {
    return value;
  }
  const effective = effectiveRate(rate, feePercent);
  if (value.currency === rate.currency && target === 'BRL') {
    return money(roundHalfAwayFromZero(value.cents * effective), target);
  }
  if (value.currency === 'BRL' && target === rate.currency) {
    return money(roundHalfAwayFromZero(value.cents / effective), target);
  }
  throw new DomainError(`Não há cotação para converter ${value.currency} em ${target}.`);
}

// Math.round arredonda -2,5 para -2; aqui -2,5 vira -3, simétrico ao +2,5
function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}
