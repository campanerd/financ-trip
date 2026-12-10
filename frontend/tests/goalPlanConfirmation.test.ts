import {
  createTripCost,
  money,
  withDestination,
  withMonths,
  withPayment,
} from '@financ-trip/backend';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  activeAssetPlan,
  appData,
  createNewGoal,
  setMainGoal,
  changeForeignCurrency,
  confirmGoalPlan,
  editAssetPlan,
  editTripPlan,
  goalPlanConfirmed,
  saveTripCost,
  updateData,
} from '../src/state/store';
import { startWithGoal } from './goals';

const chooseCar = () => setMainGoal(createNewGoal({ type: 'car' }));

describe('confirmation of the goal plan', () => {
  beforeEach(() => {
    startWithGoal('trip');
  });

  it('is not confirmed just because something was filled in', () => {
    updateData((data) => ({ ...data, trip: withDestination(data.trip, 'Testal') }));

    expect(goalPlanConfirmed()).toBe(false);
  });

  it('confirms the plan of the current type only', () => {
    chooseCar();
    confirmGoalPlan();

    expect(activeAssetPlan.value?.confirmed).toBe(true);
    expect(appData.value.trip.confirmed).toBe(false);
    expect(goalPlanConfirmed()).toBe(true);
  });

  it('takes the confirmation back when the plan card changes the plan', async () => {
    confirmGoalPlan();
    editTripPlan((plan) => withMonths(plan, 8));
    expect(goalPlanConfirmed()).toBe(false);

    confirmGoalPlan();
    await changeForeignCurrency('USD', 'keep');
    expect(goalPlanConfirmed()).toBe(false);

    chooseCar();
    confirmGoalPlan();
    editAssetPlan((plan) => withPayment(plan, { kind: 'down', percent: 20 }));
    expect(goalPlanConfirmed()).toBe(false);
  });

  it('keeps the confirmation when a cost is added in its own list', () => {
    confirmGoalPlan();
    saveTripCost(createTripCost({ id: 'rent', name: 'Aluguel', amount: money(80_000, 'EUR') }));

    expect(goalPlanConfirmed()).toBe(true);
  });

  it('looks at the plan of the current type', () => {
    confirmGoalPlan();
    chooseCar();

    expect(goalPlanConfirmed()).toBe(false);
  });
});
