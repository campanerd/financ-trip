import { describe, expect, it } from 'vitest';
import {
  assetPlanFilled,
  defaultAssetPlan,
  parseAssetPlan,
  withPayment,
} from '../../../src/features/goal/asset-plan';
import { confirmPlan, unconfirmPlan } from '../../../src/features/goal/plan-confirmation';
import {
  defaultTripPlan,
  parseTripPlan,
  tripPlanFilled,
  withDepartureMonth,
  withDestination,
} from '../../../src/features/trip/trip-plan';
import { money } from '../../../src/shared/money';

describe('plan confirmation', () => {
  it('starts unconfirmed and stays confirmed once confirmed', () => {
    const confirmed = confirmPlan(defaultTripPlan);

    expect(defaultTripPlan.confirmed).toBe(false);
    expect(confirmed.confirmed).toBe(true);
    expect(confirmPlan(confirmed)).toBe(confirmed);
  });

  it('takes the confirmation back when the plan changes', () => {
    expect(unconfirmPlan(confirmPlan(defaultTripPlan)).confirmed).toBe(false);
    expect(unconfirmPlan(defaultTripPlan)).toBe(defaultTripPlan);
  });

  it('counts the destination and the departure month as a filled trip plan', () => {
    expect(tripPlanFilled(defaultTripPlan)).toBe(false);
    expect(tripPlanFilled(withDestination(defaultTripPlan, 'Testal'))).toBe(true);
    expect(tripPlanFilled(withDepartureMonth(defaultTripPlan, '2027-02'))).toBe(true);
  });

  it('counts the value and the down payment as a filled asset plan', () => {
    expect(assetPlanFilled(defaultAssetPlan)).toBe(false);
    expect(assetPlanFilled({ ...defaultAssetPlan, value: money(5_000_000, 'BRL') })).toBe(true);
    expect(assetPlanFilled(withPayment(defaultAssetPlan, { kind: 'down', percent: 20 }))).toBe(
      true,
    );
  });

  it('reads the stored confirmation', () => {
    expect(parseTripPlan({ destination: 'Testal', confirmed: false }).confirmed).toBe(false);
    expect(parseAssetPlan({ confirmed: true }).confirmed).toBe(true);
  });

  it('treats a filled plan saved before the confirmation existed as confirmed', () => {
    expect(parseTripPlan({ destination: 'Testal' }).confirmed).toBe(true);
    expect(parseTripPlan({ months: 8 }).confirmed).toBe(false);
    expect(parseAssetPlan({ payment: { kind: 'down', percent: 20 } }).confirmed).toBe(true);
    expect(parseAssetPlan({}).confirmed).toBe(false);
  });
});
