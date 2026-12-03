import { describe, expect, it } from 'vitest';
import {
  changeCostFrom,
  costForMonth,
  createOneOffCost,
  createTripCost,
  defaultTripPlan,
  parseTripPlan,
  renameTripCost,
  withDepartureMonth,
  withDestination,
  withMonths,
  withReserve,
} from '../../../src/features/trip/trip-plan';
import { DomainError } from '../../../src/shared/domain-error';
import { money } from '../../../src/shared/money';

const rent = createTripCost({ id: 'rent', name: 'Aluguel', amount: money(35000, 'EUR') });

describe('trip plan settings', () => {
  it('starts with six months and nothing planned', () => {
    expect(defaultTripPlan).toEqual({
      months: 6,
      monthlyCosts: [],
      oneOffCosts: [],
      reserve: { kind: 'none' },
      confirmed: false,
    });
  });

  it('accepts 1 to 60 months only', () => {
    expect(withMonths(defaultTripPlan, 12).months).toBe(12);
    expect(() => withMonths(defaultTripPlan, 0)).toThrow(DomainError);
    expect(() => withMonths(defaultTripPlan, 2.5)).toThrow(DomainError);
  });

  it('sets and clears the departure month', () => {
    const plan = withDepartureMonth(defaultTripPlan, '2027-03');

    expect(plan.departureMonth).toBe('2027-03');
    expect(withDepartureMonth(plan, undefined).departureMonth).toBeUndefined();
    expect(() => withDepartureMonth(plan, 'março')).toThrow(DomainError);
  });

  it('validates the reserve', () => {
    expect(withReserve(defaultTripPlan, { kind: 'percent', percent: 10 }).reserve).toEqual({
      kind: 'percent',
      percent: 10,
    });
    expect(() => withReserve(defaultTripPlan, { kind: 'percent', percent: 0 })).toThrow(
      DomainError,
    );
    expect(() => withReserve(defaultTripPlan, { kind: 'fixed', amount: money(0, 'EUR') })).toThrow(
      DomainError,
    );
  });
});

describe('monthly costs', () => {
  it('costs the same every month by default', () => {
    expect(costForMonth(rent, 1)).toEqual(money(35000, 'EUR'));
    expect(costForMonth(rent, 6)).toEqual(money(35000, 'EUR'));
  });

  it('changes the value from a month on, keeping the months before', () => {
    const changed = changeCostFrom(rent, 4, money(40000, 'EUR'));

    expect(costForMonth(changed, 3)).toEqual(money(35000, 'EUR'));
    expect(costForMonth(changed, 4)).toEqual(money(40000, 'EUR'));
    expect(costForMonth(changed, 6)).toEqual(money(40000, 'EUR'));
  });

  it('a later change from an earlier month replaces the changes after it', () => {
    const changed = changeCostFrom(
      changeCostFrom(rent, 5, money(50000, 'EUR')),
      3,
      money(38000, 'EUR'),
    );

    expect(costForMonth(changed, 2)).toEqual(money(35000, 'EUR'));
    expect(costForMonth(changed, 6)).toEqual(money(38000, 'EUR'));
  });

  it('only counts inside its own months', () => {
    const course = createTripCost({
      id: 'c',
      name: 'Curso',
      amount: money(10000, 'EUR'),
      startMonth: 2,
      endMonth: 3,
    });

    expect(costForMonth(course, 1)).toBeUndefined();
    expect(costForMonth(course, 3)).toEqual(money(10000, 'EUR'));
    expect(costForMonth(course, 4)).toBeUndefined();
  });

  it('renames and changes the months without losing the values', () => {
    const changed = changeCostFrom(rent, 4, money(40000, 'EUR'));

    const renamed = renameTripCost(changed, { name: 'Quarto', startMonth: 1, endMonth: 5 });

    expect(renamed.name).toBe('Quarto');
    expect(costForMonth(renamed, 4)).toEqual(money(40000, 'EUR'));
    expect(costForMonth(renamed, 6)).toBeUndefined();
  });

  it('rejects an empty name, zero values and a range that ends before it starts', () => {
    expect(() => createTripCost({ id: 'x', name: ' ', amount: money(1, 'EUR') })).toThrow('nome');
    expect(() => createTripCost({ id: 'x', name: 'A', amount: money(0, 'EUR') })).toThrow(
      DomainError,
    );
    expect(() =>
      createTripCost({ id: 'x', name: 'A', amount: money(1, 'EUR'), startMonth: 3, endMonth: 2 }),
    ).toThrow(DomainError);
  });
});

describe('parseTripPlan', () => {
  it('reads back a full plan', () => {
    const plan = {
      ...withReserve(withDepartureMonth(withMonths(defaultTripPlan, 8), '2027-03'), {
        kind: 'fixed',
        amount: money(100000, 'EUR'),
      }),
      monthlyCosts: [changeCostFrom(rent, 4, money(40000, 'EUR'))],
      oneOffCosts: [createOneOffCost({ id: 'f', name: 'Passagem', amount: money(450000, 'BRL') })],
    };

    expect(parseTripPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
  });

  it('falls back to the default plan when nothing is stored', () => {
    expect(parseTripPlan(undefined)).toEqual(defaultTripPlan);
  });
});

describe('destination', () => {
  it('keeps the destination trimmed and removes it when left blank', () => {
    const plan = withDestination(defaultTripPlan, '  Bragança ');

    expect(plan.destination).toBe('Bragança');
    expect(withDestination(plan, '  ').destination).toBeUndefined();
    expect(parseTripPlan(JSON.parse(JSON.stringify(plan))).destination).toBe('Bragança');
  });

  it('rejects a destination that is too long', () => {
    expect(() => withDestination(defaultTripPlan, 'x'.repeat(41))).toThrow(DomainError);
  });
});
