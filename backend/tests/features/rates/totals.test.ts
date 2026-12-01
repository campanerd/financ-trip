import { describe, expect, it } from 'vitest';
import {
  addToTotals,
  combineTotals,
  emptyTotals,
  isZeroTotals,
  sumMoney,
  totalsIn,
} from '../../../src/features/rates/totals';
import { money } from '../../../src/shared/money';

const rate = { eurToBrl: 6, fetchedAt: '2026-12-01T12:00:00.000Z', source: 'test' };

describe('totals', () => {
  it('keeps each currency apart', () => {
    expect(sumMoney([money(100, 'BRL'), money(50, 'EUR'), money(25, 'BRL')])).toEqual({
      BRL: 125,
      EUR: 50,
    });
  });

  it('adds and subtracts', () => {
    const totals = addToTotals(addToTotals(emptyTotals, money(100, 'EUR')), money(30, 'EUR'), -1);

    expect(totals).toEqual({ BRL: 0, EUR: 70 });
    expect(combineTotals({ BRL: 10, EUR: 5 }, { BRL: 4, EUR: 5 }, -1)).toEqual({ BRL: 6, EUR: 0 });
  });

  it('knows when everything is zero', () => {
    expect(isZeroTotals(emptyTotals)).toBe(true);
    expect(isZeroTotals({ BRL: 0, EUR: 1 })).toBe(false);
  });
});

describe('totalsIn', () => {
  it('joins both currencies into the target one', () => {
    expect(totalsIn({ BRL: 1000, EUR: 100 }, 'BRL', rate)).toEqual(money(1600, 'BRL'));
    expect(totalsIn({ BRL: 600, EUR: 100 }, 'EUR', rate)).toEqual(money(200, 'EUR'));
  });

  it('needs no rate when there is nothing in the other currency', () => {
    expect(totalsIn({ BRL: 1000, EUR: 0 }, 'BRL', undefined)).toEqual(money(1000, 'BRL'));
  });

  it('gives up without a rate when a conversion is needed', () => {
    expect(totalsIn({ BRL: 1000, EUR: 1 }, 'BRL', undefined)).toBeUndefined();
  });

  it('applies the fee to the converted part', () => {
    expect(totalsIn({ BRL: 0, EUR: 100 }, 'BRL', rate, 10)).toEqual(money(660, 'BRL'));
  });
});
