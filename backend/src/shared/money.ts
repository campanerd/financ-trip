import { DomainError } from './domain-error';

// Moedas de fora que o app conhece; a do destino é escolhida entre elas
export const FOREIGN_CURRENCIES = ['EUR', 'USD', 'GBP', 'CAD', 'AUD', 'CHF'] as const;
export type ForeignCurrency = (typeof FOREIGN_CURRENCIES)[number];

// Moedas aceitas pelo app: o real e as de fora
export type Currency = 'BRL' | ForeignCurrency;

export function isForeignCurrency(value: unknown): value is ForeignCurrency {
  return FOREIGN_CURRENCIES.includes(value as ForeignCurrency);
}

// Valor em dinheiro: inteiro em centavos mais a moeda.
// Inteiros evitam o erro de ponto flutuante (0.1 + 0.2 dá 0.30000000000000004).
export type Money = {
  readonly cents: number;
  readonly currency: Currency;
};

export function money(cents: number, currency: Currency): Money {
  if (!Number.isSafeInteger(cents)) {
    throw new DomainError('O valor em centavos deve ser um número inteiro.');
  }
  return { cents, currency };
}

export function zero(currency: Currency): Money {
  return money(0, currency);
}

// Devolve um valor novo; os dois originais não são alterados
export function add(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return money(a.cents + b.cents, a.currency);
}

// O resultado pode ser negativo (ex.: saldo que falta)
export function subtract(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return money(a.cents - b.cents, a.currency);
}

// Texto para mostrar na tela, sempre no padrão brasileiro: "R$ 1.234,56" ou "€ 12,50".
// A divisão por 100 só acontece aqui, na hora de exibir.
export function format(value: Money): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: value.currency,
  }).format(value.cents / 100);
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new DomainError(
      `Não é possível somar ou subtrair valores em moedas diferentes (${a.currency} e ${b.currency}).`,
    );
  }
}
