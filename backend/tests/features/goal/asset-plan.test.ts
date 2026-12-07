import { describe, expect, it } from 'vitest';
import {
  assetGoal,
  assetPlanFilled,
  defaultAssetPlan,
  parseAssetPlan,
  withAssetDeadline,
  withAssetValue,
  withPayment,
} from '../../../src/features/goal/asset-plan';
import { createOneOffCost, withReserve } from '../../../src/features/trip/trip-plan';
import { DomainError } from '../../../src/shared/domain-error';
import { money } from '../../../src/shared/money';

const carPlan = withAssetValue(defaultAssetPlan, money(8_000_000, 'BRL'));

describe('asset plan', () => {
  it('starts with no value, paid in full, with no extras and no reserve', () => {
    expect(defaultAssetPlan).toEqual({
      payment: { kind: 'full' },
      extraCosts: [],
      reserve: { kind: 'none' },
      confirmed: false,
    });
  });

  it('sets and clears the value of the asset', () => {
    expect(carPlan.value).toEqual(money(8_000_000, 'BRL'));
    expect(withAssetValue(carPlan, undefined).value).toBeUndefined();
  });

  it('rejects a value that is not positive', () => {
    expect(() => withAssetValue(defaultAssetPlan, money(0, 'BRL'))).toThrow(DomainError);
    expect(() => withAssetValue(defaultAssetPlan, money(-100, 'BRL'))).toThrow(DomainError);
  });

  it('accepts a down payment between 0% and 100%', () => {
    expect(withPayment(carPlan, { kind: 'down', percent: 20 }).payment).toEqual({
      kind: 'down',
      percent: 20,
    });
    expect(withPayment(carPlan, { kind: 'down', percent: 100 }).payment.kind).toBe('down');
  });

  it('rejects a down payment out of range', () => {
    expect(() => withPayment(carPlan, { kind: 'down', percent: 0 })).toThrow(DomainError);
    expect(() => withPayment(carPlan, { kind: 'down', percent: 101 })).toThrow(DomainError);
    expect(() => withPayment(carPlan, { kind: 'down', percent: Number.NaN })).toThrow(DomainError);
  });
});

describe('asset plan deadline', () => {
  it('starts without a deadline', () => {
    expect(defaultAssetPlan.deadline).toBeUndefined();
  });

  it('sets and clears the month the person wants to reach the goal', () => {
    const plan = withAssetDeadline(carPlan, '2027-12');

    expect(plan.deadline).toBe('2027-12');
    expect(plan.value).toEqual(carPlan.value);
    expect(withAssetDeadline(plan, undefined)).not.toHaveProperty('deadline');
  });

  it('rejects something that is not a month', () => {
    expect(() => withAssetDeadline(carPlan, '2027-13')).toThrow(DomainError);
    expect(() => withAssetDeadline(carPlan, 'dezembro')).toThrow(DomainError);
  });

  it('counts as a filled plan, even with nothing else', () => {
    expect(assetPlanFilled(defaultAssetPlan)).toBe(false);
    expect(assetPlanFilled(withAssetDeadline(defaultAssetPlan, '2027-12'))).toBe(true);
  });

  it('is read back from what was saved, and plans from before it simply have none', () => {
    const plan = withAssetDeadline(carPlan, '2028-03');

    expect(parseAssetPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
    expect(parseAssetPlan({ value: { cents: 100, currency: 'BRL' } })).not.toHaveProperty(
      'deadline',
    );
  });

  it('rejects a broken deadline instead of dropping it', () => {
    expect(() => parseAssetPlan({ deadline: '2027-13' })).toThrow(DomainError);
    expect(() => parseAssetPlan({ deadline: 7 })).toThrow(DomainError);
  });
});

describe('assetGoal', () => {
  it('is zero while there is no value', () => {
    expect(assetGoal(defaultAssetPlan).total).toEqual({});
  });

  it('asks for the whole value when paying in full', () => {
    const goal = assetGoal(carPlan);

    expect(goal.assetCost).toEqual({ BRL: 8_000_000 });
    expect(goal.total).toEqual({ BRL: 8_000_000 });
  });

  it('asks only for the down payment when there is one', () => {
    const goal = assetGoal(withPayment(carPlan, { kind: 'down', percent: 20 }));

    expect(goal.assetCost).toEqual({ BRL: 1_600_000 });
  });

  it('rounds the down payment to the cent', () => {
    const plan = withPayment(withAssetValue(defaultAssetPlan, money(1001, 'BRL')), {
      kind: 'down',
      percent: 33,
    });

    // 1001 x 33% = 330,33 centavos
    expect(assetGoal(plan).assetCost.BRL).toBe(330);
  });

  it('adds the extra costs', () => {
    const plan = {
      ...carPlan,
      extraCosts: [
        createOneOffCost({ id: 'a', name: 'Documentação', amount: money(150_000, 'BRL') }),
        createOneOffCost({ id: 'b', name: 'Seguro', amount: money(300_000, 'BRL') }),
      ],
    };

    const goal = assetGoal(plan);

    expect(goal.extraCosts).toEqual({ BRL: 450_000 });
    expect(goal.total.BRL).toBe(8_450_000);
  });

  it('adds a percentage reserve on top of the asset and the extras', () => {
    const plan = withReserve(
      {
        ...withPayment(carPlan, { kind: 'down', percent: 50 }),
        extraCosts: [createOneOffCost({ id: 'a', name: 'ITBI', amount: money(1_000_000, 'BRL') })],
      },
      { kind: 'percent', percent: 10 },
    );

    const goal = assetGoal(plan);

    // (50% de 80.000 + 10.000) = 50.000; reserva de 10% = 5.000
    expect(goal.reserve.BRL).toBe(500_000);
    expect(goal.total.BRL).toBe(5_500_000);
  });

  it('adds a fixed reserve', () => {
    const plan = withReserve(carPlan, { kind: 'fixed', amount: money(200_000, 'BRL') });

    expect(assetGoal(plan).total.BRL).toBe(8_200_000);
  });

  it('keeps each currency in its own total', () => {
    const plan = {
      ...withAssetValue(defaultAssetPlan, money(5_000_000, 'EUR')),
      extraCosts: [createOneOffCost({ id: 'a', name: 'Mudança', amount: money(300_000, 'BRL') })],
    };

    expect(assetGoal(plan).total).toEqual({ BRL: 300_000, EUR: 5_000_000 });
  });
});

describe('parseAssetPlan', () => {
  it('falls back to the default plan when there is nothing stored', () => {
    expect(parseAssetPlan(undefined)).toEqual(defaultAssetPlan);
    expect(parseAssetPlan({})).toEqual(defaultAssetPlan);
  });

  it('reads back what was saved', () => {
    const plan = withReserve(
      {
        ...withPayment(carPlan, { kind: 'down', percent: 20 }),
        extraCosts: [createOneOffCost({ id: 'a', name: 'Seguro', amount: money(300_000, 'BRL') })],
      },
      { kind: 'percent', percent: 5 },
    );

    expect(parseAssetPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
  });

  it('rejects a broken value, down payment, reserve or extra cost', () => {
    expect(() => parseAssetPlan({ value: { cents: 0, currency: 'BRL' } })).toThrow(DomainError);
    expect(() => parseAssetPlan({ value: 'caro' })).toThrow(DomainError);
    expect(() => parseAssetPlan({ payment: { kind: 'down', percent: 500 } })).toThrow(DomainError);
    expect(() => parseAssetPlan({ payment: { kind: 'down' } })).toThrow(DomainError);
    expect(() => parseAssetPlan({ reserve: { kind: 'percent', percent: 0 } })).toThrow(DomainError);
    expect(() => parseAssetPlan({ extraCosts: [{ id: 'a' }] })).toThrow(DomainError);
  });
});
