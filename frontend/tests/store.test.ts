import { money, withDisplayCurrency } from '@financ-trip/backend';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  appData,
  deleteInstallmentPurchase,
  formatDisplay,
  rateState,
  saveInstallmentPurchase,
  toDisplay,
  updateData,
} from '../src/state/store';

const rate = {
  currency: 'EUR' as const,
  toBrl: 6,
  fetchedAt: '2026-12-01T12:00:00.000Z',
  source: 'test',
};

const showIn = (currency: 'BRL' | 'EUR') =>
  updateData((data) => ({ ...data, settings: withDisplayCurrency(data.settings, currency) }));

describe('store', () => {
  beforeEach(() => {
    showIn('BRL');
    rateState.value = { loading: false, result: { rate, stale: false } };
  });

  it('saves every change on the device', () => {
    showIn('EUR');

    expect(appData.value.settings.displayCurrency).toBe('EUR');
    expect(JSON.parse(localStorage.getItem('metatrip:data')!).settings.displayCurrency).toBe('EUR');
  });

  it('converts values to the chosen currency', () => {
    expect(toDisplay(money(1000, 'EUR'))).toEqual(money(6000, 'BRL'));

    showIn('EUR');

    expect(toDisplay(money(6000, 'BRL'))).toEqual(money(1000, 'EUR'));
  });

  it('shows a dash when a conversion is needed but there is no rate', () => {
    rateState.value = { loading: false };

    expect(formatDisplay(money(1000, 'EUR'))).toBe('—');
    expect(formatDisplay(money(1000, 'BRL')).replace(/ /g, ' ')).toBe('R$ 10,00');
  });
});

describe('installment purchases in the store', () => {
  const fridge = {
    id: 'fridge',
    amount: money(120000, 'BRL'),
    count: 6,
    firstDate: '2026-12-15',
    description: 'Geladeira',
  };

  beforeEach(() => {
    updateData((data) => ({ ...data, installmentPurchases: [] }));
  });

  it('saves a purchase on the device and replaces it when edited', () => {
    saveInstallmentPurchase(fridge);
    saveInstallmentPurchase({ ...fridge, count: 10 });

    expect(appData.value.installmentPurchases).toMatchObject([{ id: 'fridge', count: 10 }]);
    expect(JSON.parse(localStorage.getItem('metatrip:data')!).installmentPurchases).toHaveLength(1);
  });

  it('refuses an invalid purchase without saving anything', () => {
    expect(() => saveInstallmentPurchase({ ...fridge, count: 1 })).toThrow();
    expect(appData.value.installmentPurchases).toEqual([]);
  });

  it('deletes a purchase', () => {
    saveInstallmentPurchase(fridge);

    deleteInstallmentPurchase('fridge');

    expect(appData.value.installmentPurchases).toEqual([]);
  });
});
