import { money, withDisplayCurrency } from '@financ-trip/backend';
import { beforeEach, describe, expect, it } from 'vitest';
import { appData, formatDisplay, rateState, toDisplay, updateData } from '../src/state/store';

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
