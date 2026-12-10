import { describe, expect, it } from 'vitest';
import {
  addToTotals,
  amountIn,
  combineTotals,
  emptyTotals,
  isZeroTotals,
  scaleTotals,
  sumMoney,
  totalsIn,
} from '../../../src/features/rates/totals';
import { money } from '../../../src/shared/money';

const rate = {
  currency: 'EUR' as const,
  toBrl: 6,
  fetchedAt: '2026-12-01T12:00:00.000Z',
  source: 'test',
};

describe('totals', () => {
  it('keeps each currency apart', () => {
    expect(sumMoney([money(100, 'BRL'), money(50, 'EUR'), money(25, 'BRL')])).toEqual({
      BRL: 125,
      EUR: 50,
    });
  });

  it('adds and subtracts', () => {
    const totals = addToTotals(addToTotals(emptyTotals, money(100, 'EUR')), money(30, 'EUR'), -1);

    expect(totals).toEqual({ EUR: 70 });
    expect(combineTotals({ BRL: 10, EUR: 5 }, { BRL: 4, EUR: 5 }, -1)).toEqual({ BRL: 6 });
  });

  it('knows when everything is zero', () => {
    expect(isZeroTotals(emptyTotals)).toBe(true);
    expect(isZeroTotals({ EUR: 1 })).toBe(false);
  });
});

describe('sparse totals', () => {
  it('leaves out a currency that adds up to zero', () => {
    expect(emptyTotals).toEqual({});
    expect(combineTotals({ BRL: 10, EUR: 5 }, { EUR: 5 }, -1)).toEqual({ BRL: 10 });
    expect(amountIn({ BRL: 10 }, 'EUR')).toBe(0);
  });

  it('scales each currency and rounds to cents', () => {
    expect(scaleTotals({ BRL: 1005, EUR: 333 }, 0.1)).toEqual({ BRL: 101, EUR: 33 });
    expect(scaleTotals({ BRL: 4 }, 0.1)).toEqual({});
  });
});

describe('totalsIn', () => {
  it('joins both currencies into the target one', () => {
    expect(totalsIn({ BRL: 1000, EUR: 100 }, 'BRL', rate)).toEqual(money(1600, 'BRL'));
    expect(totalsIn({ BRL: 600, EUR: 100 }, 'EUR', rate)).toEqual(money(200, 'EUR'));
  });

  it('needs no rate when there is nothing in the other currency', () => {
    expect(totalsIn({ BRL: 1000 }, 'BRL', undefined)).toEqual(money(1000, 'BRL'));
  });

  it('gives up without a rate when a conversion is needed', () => {
    expect(totalsIn({ BRL: 1000, EUR: 1 }, 'BRL', undefined)).toBeUndefined();
  });

  it('applies the fee to the converted part', () => {
    expect(totalsIn({ EUR: 100 }, 'BRL', rate, 10)).toEqual(money(660, 'BRL'));
  });

  it('shows reais and euros in dollars with both rates', () => {
    const rates = { EUR: rate, USD: { ...rate, currency: 'USD' as const, toBrl: 5 } };

    // R$ 500 = 100 dólares; 100 euros = R$ 600 = 120 dólares
    expect(totalsIn({ BRL: 50000, EUR: 10000 }, 'USD', rates)).toEqual(money(22000, 'USD'));
  });

  it('gives up when the rate of the target currency is missing', () => {
    expect(totalsIn({ BRL: 50000 }, 'USD', rate)).toBeUndefined();
  });
});
