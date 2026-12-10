import { emptyAppData, money, withDisplayCurrency } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GoalPage } from '../src/pages/GoalPage';
import { MonthPage } from '../src/pages/MonthPage';
import {
  activeAssetPlan,
  appData,
  goalOverview,
  rateState,
  saveTransaction,
  today,
} from '../src/state/store';
import { startWithGoal } from './goals';

const fill = (label: string, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
const choose = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('plan of an asset goal', () => {
  beforeEach(() => {
    // Tudo em euros e sem cotação: as contas ficam exatas
    startWithGoal('car', { settings: withDisplayCurrency(emptyAppData().settings, 'EUR') });
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  const startCar = () => render(<GoalPage />);

  it('follows the type in the texts of the goal', () => {
    startCar();

    expect(screen.getByLabelText('Valor do carro')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeTruthy();
    expect(screen.getByLabelText('Meta do carro')).toBeTruthy();
  });

  it('uses neutral texts for a free goal', () => {
    startWithGoal('other');
    render(<GoalPage />);

    expect(screen.getByLabelText('Valor da meta')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeTruthy();
  });

  it('builds a car goal from the value, paid in full', () => {
    startCar();

    fill('Valor do carro', '8000000');

    expect(activeAssetPlan.value?.value).toEqual(money(8_000_000, 'EUR'));
    expect(goalOverview.value.total).toEqual({ EUR: 8_000_000 });
  });

  it('asks only for the down payment when paying with an entry', () => {
    startCar();
    fill('Valor do carro', '8000000');

    choose('Com entrada');
    fill('Percentual da entrada', '20');

    expect(activeAssetPlan.value?.payment).toEqual({ kind: 'down', percent: 20 });
    expect(goalOverview.value.total).toEqual({ EUR: 1_600_000 });
    expect(screen.getByText(/Entrada de/).textContent).toContain('16.000,00');
  });

  it('goes back to paying in full', () => {
    startCar();
    fill('Valor do carro', '8000000');
    choose('Com entrada');
    fill('Percentual da entrada', '20');

    choose('À vista');

    expect(activeAssetPlan.value?.payment).toEqual({ kind: 'full' });
    expect(goalOverview.value.total.EUR).toBe(8_000_000);
  });

  it('shows an error for an entry out of range and keeps the last valid one', () => {
    startCar();
    fill('Valor do carro', '8000000');
    choose('Com entrada');
    fill('Percentual da entrada', '20');

    fill('Percentual da entrada', '150');

    expect(screen.getByRole('alert').textContent).toContain('entre 0% e 100%');
    expect(activeAssetPlan.value?.payment).toEqual({ kind: 'down', percent: 20 });
  });

  it('clears the value of the asset when the field is emptied', () => {
    startCar();
    fill('Valor do carro', '8000000');

    fill('Valor do carro', '');

    expect(activeAssetPlan.value?.value).toBeUndefined();
    expect(goalOverview.value.total).toEqual({});
  });

  it('fills the ring with what was saved toward the asset', () => {
    startCar();
    fill('Valor do carro', '8000000');
    saveTransaction({
      id: 's1',
      kind: 'saving',
      amount: money(2_000_000, 'EUR'),
      date: today(),
    });

    expect(goalOverview.value.status?.progress).toBe(0.25);
  });
});

describe('asset extras and reserve', () => {
  beforeEach(() => {
    startWithGoal('car', { settings: withDisplayCurrency(emptyAppData().settings, 'EUR') });
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  const startCar = () => {
    render(<GoalPage />);
    fill('Valor do carro', '8000000');
  };

  it('adds extra costs to the goal and keeps them out of the trip plan', () => {
    startCar();

    fireEvent.click(within(screen.getByLabelText('Custos extras')).getByText('Custo'));
    fill('Nome', 'Documentação');
    fill('Valor', '250000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(activeAssetPlan.value?.extraCosts).toHaveLength(1);
    expect(appData.value.trip.oneOffCosts).toHaveLength(0);
    expect(goalOverview.value.total).toEqual({ EUR: 8_250_000 });
    expect(within(screen.getByLabelText('Custos extras')).getByText('Documentação')).toBeTruthy();
  });

  it('edits and removes an extra cost', () => {
    startCar();
    fireEvent.click(within(screen.getByLabelText('Custos extras')).getByText('Custo'));
    fill('Nome', 'Seguro');
    fill('Valor', '100000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    fireEvent.click(screen.getByText('Seguro'));
    fill('Valor', '150000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(goalOverview.value.total.EUR).toBe(8_150_000);

    fireEvent.click(screen.getByText('Seguro'));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir custo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Toque de novo para excluir' }));

    expect(activeAssetPlan.value?.extraCosts).toHaveLength(0);
    expect(goalOverview.value.total.EUR).toBe(8_000_000);
  });

  it('adds a percentage reserve on top of the down payment and the extras', () => {
    startCar();
    choose('Com entrada');
    fill('Percentual da entrada', '20');
    fireEvent.click(within(screen.getByLabelText('Custos extras')).getByText('Custo'));
    fill('Nome', 'Taxas');
    fill('Valor', '400000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    choose('%');
    fill('Percentual da reserva', '10');

    // entrada 16.000 + extras 4.000 = 20.000; reserva de 10% = 2.000
    expect(activeAssetPlan.value?.reserve).toEqual({ kind: 'percent', percent: 10 });
    expect(goalOverview.value.total).toEqual({ EUR: 2_200_000 });
    expect(screen.getByText(/a mais sobre a entrada e os custos extras/)).toBeTruthy();
  });

  it('adds a fixed reserve', () => {
    startCar();

    choose('Valor');
    fill('Valor da reserva', '500000');

    expect(goalOverview.value.total).toEqual({ EUR: 8_500_000 });
  });

  it('keeps the reserve of each plan apart', () => {
    startCar();
    choose('%');
    fill('Percentual da reserva', '10');

    expect(appData.value.trip.reserve).toEqual({ kind: 'none' });
  });

  it('follows the goal in the texts outside the goal screen', () => {
    startWithGoal('property');
    render(<MonthPage />);

    expect(screen.getByText(/o que guardou para o imóvel/)).toBeTruthy();
    expect(screen.queryByText(/para a viagem/)).toBeNull();
  });
});
