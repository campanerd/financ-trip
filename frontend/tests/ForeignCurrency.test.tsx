import {
  defaultAssetPlan,
  emptyAppData,
  type ExchangeRate,
  type ForeignCurrency,
  money,
  withAssetValue,
  withDestination,
  withForeignCurrency,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CurrencyToggle } from '../src/components/CurrencyToggle';
import { DestinationFields } from '../src/components/DestinationFields';
import { MoneyField } from '../src/components/MoneyField';
import { RateCard } from '../src/components/RateCard';
import { journeyOf } from '../src/goalLabels';
import { rateService } from '../src/state/services';
import {
  appData,
  extraRateState,
  formatDisplay,
  inputCurrency,
  rateState,
  totalsToDisplay,
  updateData,
} from '../src/state/store';

const rate = (currency: ForeignCurrency, toBrl: number): ExchangeRate => ({
  currency,
  toBrl,
  fetchedAt: new Date().toISOString(),
  source: 'test',
});

const useDollar = () =>
  updateData((data) => ({ ...data, settings: withForeignCurrency(data.settings, 'USD') }));

describe('foreign currency on the screens', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /Moeda de exibição/ }));
  const optionNames = () =>
    screen.getAllByRole('menuitemradio').map((option) => option.getAttribute('aria-label'));

  it('lists every currency, with reais and the destination first', () => {
    render(<CurrencyToggle />);

    expect(screen.getByRole('button', { name: 'Moeda de exibição: Reais' }).textContent).toBe('R$');
    openMenu();

    expect(optionNames()).toEqual([
      'Reais',
      'Euros, do destino',
      'Dólares',
      'Libras',
      'Dólares canadenses',
      'Dólares australianos',
      'Francos suíços',
    ]);
    expect(screen.getByRole('menuitemradio', { name: 'Reais' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('puts the currency of the destination right after the real', () => {
    useDollar();
    render(<CurrencyToggle />);
    openMenu();

    expect(optionNames().slice(0, 3)).toEqual(['Reais', 'Dólares, do destino', 'Euros']);
  });

  it('shows the app in a currency that is not the destination one, and closes the list', () => {
    render(<CurrencyToggle />);
    openMenu();

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Libras' }));

    expect(appData.value.settings.displayCurrency).toBe('GBP');
    expect(appData.value.settings.foreignCurrency).toBe('EUR');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('button', { name: 'Moeda de exibição: Libras' }).textContent).toBe('£');
  });

  it('closes the list with Esc without changing the currency', () => {
    render(<CurrencyToggle />);
    openMenu();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('menu')).toBeNull();
    expect(appData.value.settings.displayCurrency).toBe('BRL');
  });

  it('converts euros and reais into dollars through the real, with both rates', () => {
    updateData((data) => ({ ...data, settings: { ...data.settings, displayCurrency: 'USD' } }));
    rateState.value = { loading: false, result: { rate: rate('EUR', 6), stale: false } };
    extraRateState.value = { loading: false, result: { rate: rate('USD', 5), stale: false } };

    // 10 euros = R$ 60 = 12 dólares; R$ 50 = 10 dólares
    expect(formatDisplay(money(1000, 'EUR'))).toMatch(/12,00/);
    expect(totalsToDisplay({ EUR: 1000, BRL: 5000 })).toEqual(money(2200, 'USD'));
  });

  it('shows nothing in a third currency until its rate arrives', () => {
    updateData((data) => ({ ...data, settings: { ...data.settings, displayCurrency: 'USD' } }));
    rateState.value = { loading: false, result: { rate: rate('EUR', 6), stale: false } };
    extraRateState.value = { loading: false };

    expect(formatDisplay(money(1000, 'EUR'))).toBe('—');
  });

  it('starts new values in reais while showing a third currency', () => {
    expect(inputCurrency.value).toBe('BRL');
    updateData((data) => ({ ...data, settings: { ...data.settings, displayCurrency: 'EUR' } }));
    expect(inputCurrency.value).toBe('EUR');
    updateData((data) => ({ ...data, settings: { ...data.settings, displayCurrency: 'USD' } }));
    expect(inputCurrency.value).toBe('BRL');
  });

  it('lets values be typed in reais or in the currency of the destination', () => {
    useDollar();
    render(
      <MoneyField id="x" amount="" currency="BRL" onAmount={() => {}} onCurrency={() => {}} />,
    );

    const choices = within(screen.getByRole('group', { name: 'Moeda do valor' }));
    expect(choices.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'R$',
      'US$',
    ]);
  });

  it('shows the rate of the destination currency and converts with it', () => {
    useDollar();
    rateState.value = { loading: false, result: { rate: rate('USD', 5), stale: false } };
    render(<RateCard />);

    expect(screen.getByText('Cotação do dólar')).toBeTruthy();
    expect(screen.getByText(/1 US\$/)).toBeTruthy();
    expect(formatDisplay(money(1000, 'USD'))).toMatch(/50,00/);
  });

  it('does not use the rate of another currency in the math', () => {
    useDollar();
    rateState.value = { loading: false, result: { rate: rate('EUR', 6), stale: false } };
    render(<RateCard />);

    expect(screen.getByText(/Ainda sem cotação/)).toBeTruthy();
    expect(formatDisplay(money(1000, 'USD'))).toBe('—');
  });
});

describe('journey', () => {
  it('names the destination of the trip in the summary', () => {
    const trip = withDestination(emptyAppData().trip, 'Bragança');

    expect(journeyOf('trip', trip.destination)).toBe('Rumo a Bragança');
    expect(journeyOf('trip', undefined)).toBe('Rumo à viagem');
    expect(journeyOf('car', 'Bragança')).toBe('Rumo ao carro');
  });
});

describe('destination of the trip', () => {
  // Um valor de 100 € no bem: a troca de moeda precisa perguntar o que fazer com ele
  const withEuroValue = () =>
    updateData((data) => ({
      ...data,
      assets: { ...data.assets, car: withAssetValue(defaultAssetPlan, money(10000, 'EUR')) },
    }));
  const currencies = () => within(screen.getByRole('group', { name: 'Moeda do destino' }));

  beforeEach(() => {
    updateData(() => emptyAppData());
    rateState.value = { loading: false };
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('saves the destination as it is typed', () => {
    render(<DestinationFields />);

    fireEvent.input(screen.getByLabelText('Destino (opcional)'), {
      target: { value: 'Nova York' },
    });

    expect(appData.value.trip.destination).toBe('Nova York');
  });

  it('switches the currency right away when nothing was typed in it', () => {
    render(<DestinationFields />);

    fireEvent.click(currencies().getByRole('button', { name: 'Dólar americano' }));

    expect(appData.value.settings.foreignCurrency).toBe('USD');
    expect(screen.queryByText(/Como/)).toBeNull();
  });

  it('asks before switching when there are values in the old currency', () => {
    withEuroValue();
    render(<DestinationFields />);

    fireEvent.click(currencies().getByRole('button', { name: 'Libra esterlina' }));

    expect(screen.getByText(/Você tem 1 valor em €/)).toBeTruthy();
    expect(appData.value.settings.foreignCurrency).toBe('EUR');

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(appData.value.settings.foreignCurrency).toBe('EUR');
  });

  it('can keep the same numbers in the new currency', async () => {
    withEuroValue();
    render(<DestinationFields />);

    fireEvent.click(currencies().getByRole('button', { name: 'Libra esterlina' }));
    fireEvent.click(screen.getByRole('button', { name: 'Manter os números' }));

    await waitFor(() => expect(appData.value.settings.foreignCurrency).toBe('GBP'));
    expect(appData.value.assets.car.value).toEqual(money(10000, 'GBP'));
  });

  it('converts by the rates of today', async () => {
    withEuroValue();
    vi.spyOn(rateService, 'getRate').mockImplementation(async ({ currency }) => ({
      rate: rate(currency, currency === 'EUR' ? 6 : 5),
      stale: false,
    }));
    render(<DestinationFields />);

    fireEvent.click(currencies().getByRole('button', { name: 'Dólar americano' }));
    fireEvent.click(screen.getByRole('button', { name: 'Converter pela cotação de hoje' }));

    await waitFor(() => expect(appData.value.settings.foreignCurrency).toBe('USD'));
    expect(appData.value.assets.car.value).toEqual(money(12000, 'USD'));
  });

  it('changes nothing when the rate cannot be fetched', async () => {
    withEuroValue();
    vi.spyOn(rateService, 'getRate').mockRejectedValue(new Error('offline'));
    render(<DestinationFields />);

    fireEvent.click(currencies().getByRole('button', { name: 'Dólar americano' }));
    fireEvent.click(screen.getByRole('button', { name: 'Converter pela cotação de hoje' }));

    expect(await screen.findByText(/Não deu para buscar a cotação/)).toBeTruthy();
    expect(appData.value.settings.foreignCurrency).toBe('EUR');
    expect(appData.value.assets.car.value).toEqual(money(10000, 'EUR'));
  });
});
