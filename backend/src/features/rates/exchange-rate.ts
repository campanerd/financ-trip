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

// Várias cotações de uma vez, uma por moeda de fora (as que estiverem à mão)
export type Rates = Readonly<Partial<Record<ForeignCurrency, ExchangeRate>>>;

// Quem converte aceita uma cotação só ou várias
export type RateSource = ExchangeRate | Rates;

export function ratesFrom(...list: readonly (ExchangeRate | undefined)[]): Rates {
  const rates: Partial<Record<ForeignCurrency, ExchangeRate>> = {};
  for (const rate of list) {
    if (rate) {
      rates[rate.currency] = rate;
    }
  }
  return rates;
}

function rateFor(source: RateSource, currency: ForeignCurrency): ExchangeRate | undefined {
  if ('toBrl' in source) {
    return source.currency === currency ? (source as ExchangeRate) : undefined;
  }
  return (source as Rates)[currency];
}

// Há cotação para levar uma moeda até a outra (o real não precisa de cotação)
export function canConvert(from: Currency, to: Currency, source: RateSource): boolean {
  return (
    from === to ||
    ((from === 'BRL' || rateFor(source, from) !== undefined) &&
      (to === 'BRL' || rateFor(source, to) !== undefined))
  );
}

// Converte entre o real e as moedas de fora. Entre duas moedas de fora (euro em dólar), passa
// pelo real: a taxa entra nas duas pontas e se anula, sobrando a relação entre as duas cotações.
export function convert(value: Money, target: Currency, source: RateSource, feePercent = 0): Money {
  if (value.currency === target) {
    return value;
  }
  const from = value.currency === 'BRL' ? undefined : rateFor(source, value.currency);
  const to = target === 'BRL' ? undefined : rateFor(source, target);
  if ((value.currency !== 'BRL' && !from) || (target !== 'BRL' && !to)) {
    throw new DomainError(`Não há cotação para converter ${value.currency} em ${target}.`);
  }
  const inReais = from ? effectiveRate(from, feePercent) : 1;
  const perTarget = to ? effectiveRate(to, feePercent) : 1;
  return money(roundHalfAwayFromZero((value.cents * inReais) / perTarget), target);
}

// Math.round arredonda -2,5 para -2; aqui -2,5 vira -3, simétrico ao +2,5
function roundHalfAwayFromZero(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}
