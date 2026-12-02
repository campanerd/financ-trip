import { describe, expect, it } from 'vitest';
import { DomainError } from '../../src/shared/domain-error';
import {
  amountToInput,
  maskAmount,
  maskPastedAmount,
  parseAmount,
} from '../../src/shared/money-input';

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
    expect(amountToInput(123456)).toBe('1.234,56');
    expect(amountToInput(5)).toBe('0,05');
    expect(amountToInput(100000000)).toBe('1.000.000,00');
  });

  it('round-trips with parseAmount', () => {
    expect(parseAmount(amountToInput(98765))).toBe(98765);
    expect(parseAmount(amountToInput(123456789))).toBe(123456789);
  });
});

describe('maskAmount', () => {
  it('fills the digits from the cents', () => {
    expect(maskAmount('5')).toBe('0,05');
    expect(maskAmount('50')).toBe('0,50');
    expect(maskAmount('500')).toBe('5,00');
    expect(maskAmount('150000')).toBe('1.500,00');
  });

  it('keeps typing when the field already has the mask', () => {
    // Digitar mais um dígito depois de "1,23": o navegador entrega "1,234"
    expect(maskAmount('1,234')).toBe('12,34');
    expect(maskAmount('1.234,567')).toBe('12.345,67');
  });

  it('drops the last digit when the user erases one', () => {
    expect(maskAmount('1.234,5')).toBe('123,45');
    expect(maskAmount('1,0')).toBe('0,10');
    expect(maskAmount('0,0')).toBe('');
  });

  it('ignores everything that is not a digit', () => {
    expect(maskAmount('abc')).toBe('');
    expect(maskAmount('R$ 12a3')).toBe('1,23');
    expect(maskAmount('-5')).toBe('0,05');
  });

  it('is empty for no digits or only zeros', () => {
    expect(maskAmount('')).toBe('');
    expect(maskAmount('000')).toBe('');
  });

  it('drops leading zeros', () => {
    expect(maskAmount('0005')).toBe('0,05');
    expect(maskAmount('00150')).toBe('1,50');
  });

  it('stops accepting digits past the limit', () => {
    expect(maskAmount('9999999999999')).toBe('9.999.999.999,99');
    expect(parseAmount(maskAmount('9999999999999'))).toBe(999999999999);
  });

  it('is stable when applied twice', () => {
    expect(maskAmount(maskAmount('123456'))).toBe('1.234,56');
  });
});

describe('maskPastedAmount', () => {
  it('reads a pasted value as an amount, not as a sequence of digits', () => {
    expect(maskPastedAmount('12,50')).toBe('12,50');
    expect(maskPastedAmount('12,5')).toBe('12,50');
    expect(maskPastedAmount('12.50')).toBe('12,50');
    expect(maskPastedAmount('R$ 1.234,56')).toBe('1.234,56');
  });

  it('falls back to the plain mask when the text cannot be read as an amount', () => {
    expect(maskPastedAmount('1,234')).toBe('12,34');
    expect(maskPastedAmount('abc')).toBe('');
  });
});
