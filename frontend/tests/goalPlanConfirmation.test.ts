import {
  createTripCost,
  emptyAppData,
  money,
  withDestination,
  withGoalType,
  withMonths,
  withPayment,
} from '@financ-trip/backend';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  appData,
  changeForeignCurrency,
  confirmGoalPlan,
  editAssetPlan,
  editTripPlan,
  goalPlanConfirmed,
  saveTripCost,
  updateData,
} from '../src/state/store';

const chooseCar = () => updateData((data) => ({ ...data, goal: withGoalType(data.goal, 'car') }));

describe('confirmation of the goal plan', () => {
  beforeEach(() => {
    updateData(() => ({ ...emptyAppData(), goal: { type: 'trip' } }));
  });

  it('is not confirmed just because something was filled in', () => {
    updateData((data) => ({ ...data, trip: withDestination(data.trip, 'Testal') }));

    expect(goalPlanConfirmed(appData.value)).toBe(false);
  });

  it('confirms the plan of the current type only', () => {
    chooseCar();
    confirmGoalPlan();

    expect(appData.value.assets.car.confirmed).toBe(true);
    expect(appData.value.trip.confirmed).toBe(false);
    expect(goalPlanConfirmed(appData.value)).toBe(true);
  });

  it('takes the confirmation back when the plan card changes the plan', async () => {
    confirmGoalPlan();
    editTripPlan((plan) => withMonths(plan, 8));
    expect(goalPlanConfirmed(appData.value)).toBe(false);

    confirmGoalPlan();
    await changeForeignCurrency('USD', 'keep');
    expect(goalPlanConfirmed(appData.value)).toBe(false);

    chooseCar();
    confirmGoalPlan();
    editAssetPlan((plan) => withPayment(plan, { kind: 'down', percent: 20 }));
    expect(goalPlanConfirmed(appData.value)).toBe(false);
  });

  it('keeps the confirmation when a cost is added in its own list', () => {
    confirmGoalPlan();
    saveTripCost(createTripCost({ id: 'rent', name: 'Aluguel', amount: money(80_000, 'EUR') }));

    expect(goalPlanConfirmed(appData.value)).toBe(true);
  });

  it('looks at the plan of the current type', () => {
    confirmGoalPlan();
    chooseCar();

    expect(goalPlanConfirmed(appData.value)).toBe(false);
  });
});
