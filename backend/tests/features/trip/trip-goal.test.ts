import { describe, expect, it } from 'vitest';
import {
  monthTotals,
  tripGoal,
  tripSchedule,
  tripStatus,
} from '../../../src/features/trip/trip-goal';
import {
  changeCostFrom,
  createOneOffCost,
  createTripCost,
  defaultTripPlan,
  type TripPlan,
  withDepartureMonth,
  withReserve,
} from '../../../src/features/trip/trip-plan';
import { money } from '../../../src/shared/money';

const rate = { eurToBrl: 6, fetchedAt: '2026-12-01T12:00:00.000Z', source: 'test' };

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
  oneOffCosts: [createOneOffCost({ id: 'f', name: 'Passagem', amount: money(500000, 'BRL') })],
};

describe('tripGoal', () => {
  it('adds every month of the stay, honoring the changes', () => {
    // Aluguel: 3 x 300 + 3 x 400 = 2100; comida: 6 x 200 = 1200
    expect(tripGoal(plan).livingCosts).toEqual({ BRL: 0, EUR: 330000 });
  });

  it('adds the one-off costs in their own currency', () => {
    expect(tripGoal(plan).total).toEqual({ BRL: 500000, EUR: 330000 });
  });

  it('adds a percentage reserve on top of everything', () => {
    const goal = tripGoal(withReserve(plan, { kind: 'percent', percent: 10 }));

    expect(goal.reserve).toEqual({ BRL: 50000, EUR: 33000 });
    expect(goal.total).toEqual({ BRL: 550000, EUR: 363000 });
  });

  it('adds a fixed reserve', () => {
    const goal = tripGoal(withReserve(plan, { kind: 'fixed', amount: money(100000, 'EUR') }));

    expect(goal.total).toEqual({ BRL: 500000, EUR: 430000 });
  });

  it('is zero for an empty plan', () => {
    expect(tripGoal(defaultTripPlan).total).toEqual({ BRL: 0, EUR: 0 });
  });
});

describe('monthTotals and tripSchedule', () => {
  it('shows each month with its own total', () => {
    expect(monthTotals(plan, 1)).toEqual({ BRL: 0, EUR: 50000 });
    expect(monthTotals(plan, 4)).toEqual({ BRL: 0, EUR: 60000 });
  });

  it('names the months when the departure month is known', () => {
    const schedule = tripSchedule(withDepartureMonth(plan, '2027-11'));

    expect(schedule).toHaveLength(6);
    expect(schedule[0].calendarMonth).toBe('2027-11');
    expect(schedule[2].calendarMonth).toBe('2028-01');
  });
});

describe('tripStatus', () => {
  const goal = { BRL: 0, EUR: 100000 };

  it('says how much is missing in the chosen currency', () => {
    const status = tripStatus(goal, { BRL: 300000, EUR: 0 }, 'EUR', rate);

    expect(status?.saved).toEqual(money(50000, 'EUR'));
    expect(status?.missing).toEqual(money(50000, 'EUR'));
    expect(status?.progress).toBe(0.5);
  });

  it('shows the surplus once the goal is reached', () => {
    const status = tripStatus(goal, { BRL: 0, EUR: 120000 }, 'EUR', rate);

    expect(status?.missing).toEqual(money(0, 'EUR'));
    expect(status?.surplus).toEqual(money(20000, 'EUR'));
    expect(status?.progress).toBe(1);
  });

  it('counts the fee when buying euros with reais', () => {
    // Com 10% de taxa, cada euro custa R$ 6,60: R$ 6.600 compram 1.000 euros
    expect(tripStatus(goal, { BRL: 660000, EUR: 0 }, 'EUR', rate, 10)?.progress).toBe(1);
  });

  it('cannot tell without a rate when currencies are mixed', () => {
    expect(tripStatus(goal, { BRL: 100, EUR: 0 }, 'EUR', undefined)).toBeUndefined();
  });
});
