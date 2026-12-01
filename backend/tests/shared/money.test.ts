import { describe, expect, it } from 'vitest';
import { DomainError } from '../../src/shared/domain-error';
import { add, format, money, subtract, zero } from '../../src/shared/money';

// O Intl usa espaço não separável entre o símbolo e o número; troca por espaço comum para comparar
const text = (value: string) => value.replace(/ /g, ' ');

describe('money', () => {
  it('creates a value from integer cents', () => {
    expect(money(1250, 'BRL')).toEqual({ cents: 1250, currency: 'BRL' });
  });

  it('rejects cents that are not an integer', () => {
    expect(() => money(10.5, 'BRL')).toThrow(DomainError);
  });

  it('creates zero in the given currency', () => {
    expect(zero('EUR')).toEqual({ cents: 0, currency: 'EUR' });
  });
});

describe('add', () => {
  it('adds values in the same currency', () => {
    expect(add(money(1000, 'BRL'), money(250, 'BRL'))).toEqual(money(1250, 'BRL'));
  });

  it('is exact where floating point is not (10 + 20 cents)', () => {
    expect(add(money(10, 'EUR'), money(20, 'EUR')).cents).toBe(30);
  });

  it('does not change the original values', () => {
    const a = money(1000, 'BRL');
    const b = money(250, 'BRL');

    add(a, b);

    expect(a.cents).toBe(1000);
    expect(b.cents).toBe(250);
  });

  it('rejects different currencies', () => {
    expect(() => add(money(100, 'BRL'), money(100, 'EUR'))).toThrow(DomainError);
  });
});

describe('subtract', () => {
  it('subtracts values in the same currency', () => {
    expect(subtract(money(1000, 'EUR'), money(250, 'EUR'))).toEqual(money(750, 'EUR'));
  });

  it('can return a negative value', () => {
    expect(subtract(money(100, 'BRL'), money(250, 'BRL')).cents).toBe(-150);
  });

  it('rejects different currencies', () => {
    expect(() => subtract(money(100, 'BRL'), money(100, 'EUR'))).toThrow(DomainError);
  });
});

describe('format', () => {
  it('formats reais with thousands separator', () => {
    expect(text(format(money(123456, 'BRL')))).toBe('R$ 1.234,56');
  });

  it('formats euros', () => {
    expect(text(format(money(1250, 'EUR')))).toBe('€ 12,50');
  });

  it('formats negative values', () => {
    expect(text(format(money(-150, 'BRL')))).toBe('-R$ 1,50');
  });
});
