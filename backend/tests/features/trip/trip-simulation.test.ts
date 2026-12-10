import { describe, expect, it } from 'vitest';
import { simulateTrip } from '../../../src/features/trip/trip-simulation';
import {
  changeCostFrom,
  createOneOffCost,
  createTripCost,
  defaultTripPlan,
  type TripPlan,
  withReserve,
} from '../../../src/features/trip/trip-plan';
import { money } from '../../../src/shared/money';

const rate = {
  currency: 'EUR' as const,
  toBrl: 6,
  fetchedAt: '2026-12-01T12:00:00.000Z',
  source: 'test',
};

// 6 meses: aluguel 300 nos 3 primeiros e 400 depois, mais 200 de comida (500, 500, 500, 600, 600, 600)
// e 1.000 de passagem. Meta: 3.300 + 1.000 = 4.300 euros.
const plan: TripPlan = {
  ...defaultTripPlan,
  monthlyCosts: [
    changeCostFrom(
      createTripCost({ id: 'rent', name: 'Aluguel', amount: money(30000, 'EUR') }),
      4,
      money(40000, 'EUR'),
    ),
    createTripCost({ id: 'food', name: 'Comida', amount: money(20000, 'EUR') }),
  ],
  oneOffCosts: [createOneOffCost({ id: 'f', name: 'Passagem', amount: money(100000, 'EUR') })],
};

const eur = (cents: number) => money(cents, 'EUR');

describe('simulateTrip', () => {
  it('pays the one-off costs first and then the months in order', () => {
    // 1.000 de passagem + 500 + 500 + 500 = 2.500; sobram 300 dos 600 do 4º mês
    const simulation = simulateTrip(plan, eur(280000), rate);

    expect(simulation).toEqual({
      months: 6,
      oneOffsCovered: true,
      coveredMonths: 3,
      partialMonth: 0.5,
      missing: eur(150000),
      surplus: eur(0),
    });
  });

  it('honors the months where the cost changes', () => {
    // 1.000 + 500 x 3 + 600 = 3.100: o 4º mês custa mais e entra inteiro
    expect(simulateTrip(plan, eur(310000), rate)?.coveredMonths).toBe(4);
  });

  it('covers the whole stay and shows what is left over', () => {
    const simulation = simulateTrip(plan, eur(500000), rate);

    expect(simulation?.coveredMonths).toBe(6);
    expect(simulation?.partialMonth).toBe(0);
    expect(simulation?.missing).toEqual(eur(0));
    expect(simulation?.surplus).toEqual(eur(70000));
  });

  it('says when not even the one-off costs fit', () => {
    const simulation = simulateTrip(plan, eur(50000), rate);

    expect(simulation?.oneOffsCovered).toBe(false);
    expect(simulation?.coveredMonths).toBe(0);
    expect(simulation?.missing).toEqual(eur(380000));
  });

  it('works with nothing saved and no one-off costs', () => {
    const simulation = simulateTrip({ ...plan, oneOffCosts: [] }, eur(0), rate);

    expect(simulation?.oneOffsCovered).toBe(true);
    expect(simulation?.coveredMonths).toBe(0);
    expect(simulation?.partialMonth).toBe(0);
  });

  it('leaves the reserve for last: every month paid, still missing the reserve', () => {
    const withCushion = withReserve(plan, { kind: 'fixed', amount: eur(50000) });
    const simulation = simulateTrip(withCushion, eur(430000), rate);

    expect(simulation?.coveredMonths).toBe(6);
    expect(simulation?.missing).toEqual(eur(50000));
  });

  it('converts to the currency of the typed amount, with the fee', () => {
    // 4.300 euros a R$ 6 = R$ 25.800; com 10% de taxa, R$ 28.380
    const simulation = simulateTrip(plan, money(2838000, 'BRL'), rate, 10);

    expect(simulation?.coveredMonths).toBe(6);
    expect(simulation?.missing).toEqual(money(0, 'BRL'));
    expect(simulation?.surplus).toEqual(money(0, 'BRL'));
  });

  it('does not lose a month to conversion rounding when the amount is exactly the goal', () => {
    const odd = { ...rate, toBrl: 6.1234 };
    const exact = simulateTrip(plan, eur(430000), odd);
    const inReais = simulateTrip(plan, money(2633062, 'BRL'), odd);

    expect(exact?.coveredMonths).toBe(6);
    expect(inReais?.coveredMonths).toBe(6);
  });

  it('works in a third currency with the rates of both', () => {
    // 4.300 euros a R$ 6 = R$ 25.800 = 5.160 dólares a R$ 5
    const rates = { EUR: rate, USD: { ...rate, currency: 'USD' as const, toBrl: 5 } };
    const simulation = simulateTrip(plan, money(516000, 'USD'), rates);

    expect(simulation?.coveredMonths).toBe(6);
    expect(simulation?.missing).toEqual(money(0, 'USD'));
  });

  it('cannot tell without a rate when currencies are mixed', () => {
    expect(simulateTrip(plan, money(100000, 'BRL'), undefined)).toBeUndefined();
  });
});
