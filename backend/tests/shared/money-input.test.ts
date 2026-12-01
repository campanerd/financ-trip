import { describe, expect, it } from 'vitest';
import { DomainError } from '../../src/shared/domain-error';
import { amountToInput, parseAmount } from '../../src/shared/money-input';

describe('parseAmount', () => {
  it('reads whole values', () => {
    expect(parseAmount('500')).toBe(50000);
  });

  it('reads the Brazilian format', () => {
    expect(parseAmount('1.234,56')).toBe(123456);
    expect(parseAmount('12,5')).toBe(1250);
    expect(parseAmount('0,99')).toBe(99);
  });

  it('reads a dot as the decimal separator when it has up to two digits after it', () => {
    expect(parseAmount('12.50')).toBe(1250);
    expect(parseAmount('12.5')).toBe(1250);
  });

  it('reads a dot with three digits after it as a thousands separator', () => {
    expect(parseAmount('1.234')).toBe(123400);
    expect(parseAmount('1.234.567')).toBe(123456700);
  });

  it('ignores currency symbols and spaces', () => {
    expect(parseAmount('R$ 1.000,00')).toBe(100000);
    expect(parseAmount('€ 350')).toBe(35000);
  });

  it('rejects empty text, letters and too many decimals', () => {
    expect(() => parseAmount('')).toThrow(DomainError);
    expect(() => parseAmount('dez')).toThrow(DomainError);
    expect(() => parseAmount('1,234')).toThrow('2 casas');
  });
});

describe('amountToInput', () => {
  it('turns cents back into the editing format', () => {
    expect(amountToInput(123456)).toBe('1234,56');
    expect(amountToInput(5)).toBe('0,05');
  });

  it('round-trips with parseAmount', () => {
    expect(parseAmount(amountToInput(98765))).toBe(98765);
  });
});
