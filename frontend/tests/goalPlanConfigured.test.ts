import {
  emptyAppData,
  money,
  withAssetValue,
  withDepartureMonth,
  withDestination,
  withGoalType,
  withPayment,
} from '@financ-trip/backend';
import { describe, expect, it } from 'vitest';
import { goalPlanConfigured } from '../src/state/store';

const asCar = () => {
  const data = emptyAppData();
  return { ...data, goal: withGoalType(data.goal, 'car') };
};

describe('goalPlanConfigured', () => {
  it('is false for a plan nobody touched', () => {
    expect(goalPlanConfigured(emptyAppData())).toBe(false);
    expect(goalPlanConfigured(asCar())).toBe(false);
  });

  it('counts the destination and the departure month of a trip', () => {
    const data = emptyAppData();

    expect(goalPlanConfigured({ ...data, trip: withDestination(data.trip, 'Testal') })).toBe(true);
    expect(goalPlanConfigured({ ...data, trip: withDepartureMonth(data.trip, '2027-02') })).toBe(
      true,
    );
  });

  it('counts the value and the down payment of an asset', () => {
    const car = asCar();

    expect(
      goalPlanConfigured({ ...car, asset: withAssetValue(car.asset, money(5000000, 'BRL')) }),
    ).toBe(true);
    expect(
      goalPlanConfigured({ ...car, asset: withPayment(car.asset, { kind: 'down', percent: 20 }) }),
    ).toBe(true);
  });

  it('looks only at the plan of the current type', () => {
    const data = emptyAppData();
    const tripWithDestination = { ...data, trip: withDestination(data.trip, 'Testal') };

    expect(
      goalPlanConfigured({ ...tripWithDestination, goal: withGoalType(data.goal, 'car') }),
    ).toBe(false);
  });
});
