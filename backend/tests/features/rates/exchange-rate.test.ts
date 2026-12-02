import { describe, expect, it } from 'vitest';
import {
  convert,
  effectiveRate,
  type ExchangeRate,
} from '../../../src/features/rates/exchange-rate';
import { DomainError } from '../../../src/shared/domain-error';
import { money } from '../../../src/shared/money';

const rate = (toBrl: number): ExchangeRate => ({
  currency: 'EUR',
  toBrl,
  fetchedAt: '2026-12-01T12:00:00.000Z',
  source: 'test',
});

describe('convert', () => {
  it('converts euros to reais', () => {
    expect(convert(money(1000, 'EUR'), 'BRL', rate(6))).toEqual(money(6000, 'BRL'));
  });

  it('converts reais to euros', () => {
    expect(convert(money(6000, 'BRL'), 'EUR', rate(6))).toEqual(money(1000, 'EUR'));
  });

  it('returns the same value when the currency does not change', () => {
    const value = money(1234, 'BRL');

    expect(convert(value, 'BRL', rate(6))).toBe(value);
  });

  it('applies the fee in both directions with the same effective rate', () => {
    expect(convert(money(1000, 'EUR'), 'BRL', rate(6), 10)).toEqual(money(6600, 'BRL'));
    expect(convert(money(6600, 'BRL'), 'EUR', rate(6), 10)).toEqual(money(1000, 'EUR'));
  });

  it('rounds to the nearest cent', () => {
    expect(convert(money(100, 'BRL'), 'EUR', rate(6))).toEqual(money(17, 'EUR'));
  });

  it('rounds halves away from zero, symmetric for negative values', () => {
    expect(convert(money(5, 'BRL'), 'EUR', rate(2)).cents).toBe(3);
    expect(convert(money(-5, 'BRL'), 'EUR', rate(2)).cents).toBe(-3);
  });

  it('rejects a negative fee', () => {
    expect(() => convert(money(100, 'EUR'), 'BRL', rate(6), -1)).toThrow(DomainError);
  });
});

describe('effectiveRate', () => {
  it('adds the fee percentage to the rate', () => {
    expect(effectiveRate(rate(6), 5)).toBeCloseTo(6.3);
  });

  it('keeps the rate when there is no fee', () => {
    expect(effectiveRate(rate(6), 0)).toBe(6);
  });
});
