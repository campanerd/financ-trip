import {
  defaultAssetPlan,
  defaultTripPlan,
  money,
  withAssetValue,
  withAssetDeadline,
  withDepartureMonth,
  withDestination,
  withPayment,
  withReserve,
} from '@financ-trip/backend';
import { describe, expect, it } from 'vitest';
import { describeAssetPlan, describeReserve, describeTripPlan } from '../src/planSummary';

// Intl usa espaço fixo entre o símbolo e o número
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('plan summary', () => {
  it('describes a trip plan with everything filled in', () => {
    let plan = withDestination(defaultTripPlan, 'Bragança');
    plan = withDepartureMonth(plan, '2027-02');
    plan = withReserve(plan, { kind: 'percent', percent: 10 });

    expect(describeTripPlan(plan, 'EUR')).toBe(
      'Bragança · € · 6 meses · ida em fev/27 · reserva de 10%',
    );
  });

  it('leaves out of the trip summary what was not filled in', () => {
    expect(describeTripPlan(defaultTripPlan, 'USD')).toBe('US$ · 6 meses');
  });

  it('describes an asset plan paid with a down payment', () => {
    let plan = withAssetValue(defaultAssetPlan, money(8000000, 'BRL'));
    plan = withPayment(plan, { kind: 'down', percent: 20 });
    plan = withReserve(plan, { kind: 'fixed', amount: money(200000, 'BRL') });

    expect(plain(describeAssetPlan(plan))).toBe(
      'R$ 80.000,00 · entrada de 20% · reserva de R$ 2.000,00',
    );
  });

  it('shows the deadline of an asset plan between the payment and the reserve', () => {
    let plan = withAssetValue(defaultAssetPlan, money(8000000, 'BRL'));
    plan = withAssetDeadline(plan, '2027-12');
    plan = withReserve(plan, { kind: 'percent', percent: 10 });

    expect(plain(describeAssetPlan(plan))).toBe(
      'R$ 80.000,00 · à vista · até dez/27 · reserva de 10%',
    );
  });

  it('says when the value of the asset is still missing', () => {
    expect(describeAssetPlan(defaultAssetPlan)).toBe('valor a definir · à vista');
  });

  it('describes the reserve only when there is one', () => {
    expect(describeReserve({ kind: 'none' })).toBeUndefined();
    expect(describeReserve({ kind: 'percent', percent: 12.5 })).toBe('reserva de 12,5%');
  });
});
