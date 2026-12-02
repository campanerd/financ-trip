import { DomainError } from './domain-error';
import { type Currency, isForeignCurrency, type Money, money } from './money';

// Leitura defensiva de dados que vêm de fora (localStorage, arquivo de backup).
// Os erros dizem qual campo está errado, em português, para aparecer na tela.

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isCurrency(value: unknown): value is Currency {
  return value === 'BRL' || isForeignCurrency(value);
}

export function readMoney(value: unknown, field: string): Money {
  if (!isRecord(value) || !isCurrency(value.currency) || typeof value.cents !== 'number') {
    throw new DomainError(`Valor inválido em "${field}".`);
  }
  return money(value.cents, value.currency);
}

export function readString(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new DomainError(`Texto inválido em "${field}".`);
  }
  return value;
}

export function readNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new DomainError(`Número inválido em "${field}".`);
  }
  return value;
}

// Campo ausente vira lista vazia (dados antigos); qualquer outra coisa que não seja lista é erro
export function readArray(value: unknown, field: string): unknown[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new DomainError(`Lista inválida em "${field}".`);
  }
  return value;
}
