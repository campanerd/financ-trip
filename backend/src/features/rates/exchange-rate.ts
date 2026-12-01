import { DomainError } from '../../shared/domain-error';
import { type Currency, type Money, money } from '../../shared/money';

// Cotação do euro em reais (quantos reais custa 1 euro)
export type ExchangeRate = {
  readonly eurToBrl: number;
  // Quando a cotação foi buscada (data e hora ISO)
  readonly fetchedAt: string;
  // De onde veio (ex.: AwesomeAPI)
  readonly source: string;
};

// Cotação com a taxa embutida (IOF, corretora, Wise): é o que de fato se paga por 1 euro.
// A mesma cotação efetiva vale nos dois sentidos, então converter e voltar nunca "ganha" dinheiro.
export function effectiveRate(rate: ExchangeRate, feePercent: number): number {
  if (!Number.isFinite(feePercent) || feePercent < 0) {
    throw new DomainError('A taxa de câmbio deve ser um percentual igual ou maior que zero.');
  }
  return rate.eurToBrl * (1 + feePercent / 100);
}

export function convert(value: Money, target: Currency, rate: ExchangeRate, feePercent = 0): Money {
  if (value.currency === target) {
    return value;
  }
  const effective = effectiveRate(rate, feePercent);
  const cents = target === 'BRL' ? value.cents * effective : value.cents / effective;
  return money(roundHalfAwayFromZero(cents), target);
}

// Math.round arredonda -2,5 para -2; aqui -2,5 vira -3, simétrico ao +2,5
function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}
