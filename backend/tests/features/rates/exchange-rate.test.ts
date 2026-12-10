import { describe, expect, it } from 'vitest';
import {
  canConvert,
  convert,
  effectiveRate,
  type ExchangeRate,
  ratesFrom,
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

describe('convert with several rates', () => {
  const dollar: ExchangeRate = { ...rate(5), currency: 'USD' };
  const rates = ratesFrom(rate(6), dollar);

  it('converts between two foreign currencies through the real', () => {
    // 100 euros = R$ 600 = 120 dólares
    expect(convert(money(10000, 'EUR'), 'USD', rates)).toEqual(money(12000, 'USD'));
    expect(convert(money(12000, 'USD'), 'EUR', rates)).toEqual(money(10000, 'EUR'));
  });

  it('cancels the fee between two foreign currencies', () => {
    expect(convert(money(10000, 'EUR'), 'USD', rates, 10)).toEqual(money(12000, 'USD'));
  });

  it('still converts to and from the real, with the fee', () => {
    expect(convert(money(1000, 'USD'), 'BRL', rates, 10)).toEqual(money(5500, 'BRL'));
    expect(convert(money(5500, 'BRL'), 'USD', rates, 10)).toEqual(money(1000, 'USD'));
  });

  it('rejects a currency without a rate', () => {
    expect(() => convert(money(100, 'GBP'), 'BRL', rates)).toThrow(DomainError);
    expect(() => convert(money(100, 'EUR'), 'GBP', rates)).toThrow(DomainError);
  });

  it('says which conversions are possible', () => {
    expect(canConvert('EUR', 'USD', rates)).toBe(true);
    expect(canConvert('BRL', 'BRL', {})).toBe(true);
    expect(canConvert('EUR', 'GBP', rates)).toBe(false);
    expect(canConvert('BRL', 'USD', rate(6))).toBe(false);
    expect(canConvert('BRL', 'EUR', rate(6))).toBe(true);
  });

  it('leaves out missing rates', () => {
    expect(ratesFrom(undefined, dollar)).toEqual({ USD: dollar });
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
