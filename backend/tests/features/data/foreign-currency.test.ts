import { describe, expect, it } from 'vitest';
import { type AppData, emptyAppData, parseAppData } from '../../../src/features/data/app-data';
import {
  countForeignValues,
  crossRate,
  switchForeignCurrency,
} from '../../../src/features/data/foreign-currency';
import { createRecurringItem } from '../../../src/features/dues/recurring-item';
import { createGoal } from '../../../src/features/goal/goal';
import { defaultAssetPlan, withAssetValue } from '../../../src/features/goal/asset-plan';
import type { ExchangeRate } from '../../../src/features/rates/exchange-rate';
import { withDisplayCurrency } from '../../../src/features/settings/settings';
import {
  createOneOffCost,
  createTripCost,
  defaultTripPlan,
  withDestination,
  withReserve,
} from '../../../src/features/trip/trip-plan';
import { createTransaction } from '../../../src/features/ledger/transaction';
import { DomainError } from '../../../src/shared/domain-error';
import { type ForeignCurrency, money } from '../../../src/shared/money';

const rate = (currency: ForeignCurrency, toBrl: number): ExchangeRate => ({
  currency,
  toBrl,
  fetchedAt: '2026-12-02T12:00:00.000Z',
  source: 'test',
});

// 1 € = R$ 6,00 e 1 US$ = R$ 5,00: 1 € vale US$ 1,20
const euro = rate('EUR', 6);
const dollar = rate('USD', 5);

// Um pouco de tudo: em euros e em reais, nos lugares onde há dinheiro
function sample(): AppData {
  const empty = emptyAppData();
  return {
    ...empty,
    settings: withDisplayCurrency(empty.settings, 'EUR'),
    transactions: [
      createTransaction({
        id: 't1',
        kind: 'saving',
        amount: money(10000, 'EUR'),
        date: '2026-12-01',
      }),
      createTransaction({
        id: 't2',
        kind: 'income',
        amount: money(500000, 'BRL'),
        date: '2026-12-01',
      }),
    ],
    recurringItems: [
      createRecurringItem({
        id: 'r1',
        kind: 'expense',
        amount: money(3000, 'EUR'),
        dayOfMonth: 5,
        startMonth: '2026-12',
      }),
    ],
    trip: withReserve(
      {
        ...defaultTripPlan,
        monthlyCosts: [createTripCost({ id: 'c1', name: 'Aluguel', amount: money(50000, 'EUR') })],
        oneOffCosts: [
          createOneOffCost({ id: 'o1', name: 'Passagem', amount: money(300000, 'BRL') }),
        ],
      },
      { kind: 'fixed', amount: money(100000, 'EUR') },
    ),
    goals: [
      createGoal(
        { id: 'car', type: 'car' },
        withAssetValue(defaultAssetPlan, money(2000000, 'EUR')),
      ),
    ],
  };
}

function carValue(data: AppData) {
  const [car] = data.goals;
  return car.type === 'trip' ? undefined : car.plan.value;
}

describe('crossRate', () => {
  it('goes from one foreign currency to the other through the real', () => {
    expect(crossRate(euro, dollar)).toBeCloseTo(1.2);
  });
});

describe('countForeignValues', () => {
  it('counts every value in the current foreign currency, wherever it is', () => {
    expect(countForeignValues(sample())).toBe(5);
    expect(countForeignValues(emptyAppData())).toBe(0);
  });
});

describe('switchForeignCurrency', () => {
  it('converts the values typed in the old currency by today’s rate', () => {
    const data = switchForeignCurrency(sample(), 'USD', {
      kind: 'convert',
      from: euro,
      to: dollar,
    });

    expect(data.settings).toMatchObject({ foreignCurrency: 'USD', displayCurrency: 'USD' });
    expect(data.transactions[0].amount).toEqual(money(12000, 'USD'));
    expect(data.recurringItems[0].amount).toEqual(money(3600, 'USD'));
    expect(data.trip.monthlyCosts[0].versions[0].amount).toEqual(money(60000, 'USD'));
    expect(data.trip.reserve).toEqual({ kind: 'fixed', amount: money(120000, 'USD') });
    expect(carValue(data)).toEqual(money(2400000, 'USD'));
    expect(countForeignValues(data)).toBe(5);
  });

  it('leaves the values in reais alone', () => {
    const data = switchForeignCurrency(sample(), 'USD', {
      kind: 'convert',
      from: euro,
      to: dollar,
    });

    expect(data.transactions[1].amount).toEqual(money(500000, 'BRL'));
    expect(data.trip.oneOffCosts[0].amount).toEqual(money(300000, 'BRL'));
  });

  it('can keep the same numbers in the new currency', () => {
    const data = switchForeignCurrency(sample(), 'GBP', { kind: 'keep' });

    expect(data.transactions[0].amount).toEqual(money(10000, 'GBP'));
    expect(carValue(data)).toEqual(money(2000000, 'GBP'));
  });

  it('keeps everything else as it was, and the result loads back', () => {
    const before = { ...sample(), trip: withDestination(sample().trip, 'Nova York') };
    const data = switchForeignCurrency(before, 'USD', { kind: 'keep' });

    expect(data.trip.destination).toBe('Nova York');
    expect(data.transactions.map((item) => item.id)).toEqual(['t1', 't2']);
    expect(parseAppData(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it('does nothing when the currency is the same', () => {
    const data = sample();

    expect(switchForeignCurrency(data, 'EUR', { kind: 'keep' })).toBe(data);
  });

  it('refuses rates of other currencies', () => {
    expect(() =>
      switchForeignCurrency(sample(), 'GBP', { kind: 'convert', from: euro, to: dollar }),
    ).toThrow(DomainError);
  });
});
