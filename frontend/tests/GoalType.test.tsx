import { emptyAppData, money, withDisplayCurrency } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TabBar } from '../src/components/TabBar';
import { GoalPage } from '../src/pages/GoalPage';
import {
  appData,
  goalOverview,
  goalType,
  rateState,
  saveTransaction,
  today,
  tripOverview,
  updateData,
} from '../src/state/store';

const fill = (label: string, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
const choose = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('goal type', () => {
  beforeEach(() => {
    // Tudo em euros e sem cotação: as contas ficam exatas
    updateData(() => ({
      ...emptyAppData(),
      settings: withDisplayCurrency(emptyAppData().settings, 'EUR'),
    }));
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('starts as a trip and offers the four types', () => {
    render(<GoalPage />);

    const picker = within(screen.getByRole('group', { name: 'Tipo de meta' }));
    expect(picker.getByRole('button', { name: 'Viagem' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(picker.getByRole('button', { name: 'Carro' })).toBeTruthy();
    expect(picker.getByRole('button', { name: 'Imóvel' })).toBeTruthy();
    expect(picker.getByRole('button', { name: 'Outra' })).toBeTruthy();
  });

  it('switches right away while nothing was filled in', () => {
    render(<GoalPage />);

    choose('Carro');

    expect(goalType.value).toBe('car');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText('Valor do carro')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar pro carro' })).toBeTruthy();
    expect(screen.getByLabelText('Meta do carro')).toBeTruthy();
  });

  it('follows the type in the texts of each goal', () => {
    render(<GoalPage />);

    choose('Imóvel');
    expect(screen.getByLabelText('Valor do imóvel')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar pro imóvel' })).toBeTruthy();

    choose('Outra');
    expect(screen.getByLabelText('Valor da meta')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar pra meta' })).toBeTruthy();
  });

  it('asks before leaving a trip plan that has data, and keeps that plan', () => {
    render(<GoalPage />);
    fireEvent.click(within(screen.getByLabelText('Gastos únicos')).getByText('Gasto'));
    fill('Nome', 'Seguro');
    fill('Valor', '100000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    choose('Carro');

    expect(goalType.value).toBe('trip');
    expect(screen.getByRole('alert').textContent).toContain('Trocar para Carro');
    expect(screen.getByRole('alert').textContent).toContain('plano da viagem fica guardado');

    choose('Trocar');

    expect(goalType.value).toBe('car');
    // O plano da viagem continua guardado
    expect(appData.value.trip.oneOffCosts).toHaveLength(1);

    choose('Viagem');

    expect(goalType.value).toBe('trip');
    expect(tripOverview.value.goal.total.EUR).toBe(100000);
  });

  it('stays on the current type when the change is cancelled', () => {
    render(<GoalPage />);
    fireEvent.click(within(screen.getByLabelText('Gastos únicos')).getByText('Gasto'));
    fill('Nome', 'Seguro');
    fill('Valor', '100000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    choose('Carro');
    choose('Cancelar');

    expect(goalType.value).toBe('trip');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('moves between a car and a property without asking, since they share the plan', () => {
    render(<GoalPage />);
    choose('Carro');
    fill('Valor do carro', '5000000');

    choose('Imóvel');

    expect(goalType.value).toBe('property');
    expect(screen.queryByRole('alert')).toBeNull();
    expect((screen.getByLabelText('Valor do imóvel') as HTMLInputElement).value).toBe('50.000,00');
  });

  it('builds a car goal from the value, paid in full', () => {
    render(<GoalPage />);
    choose('Carro');

    fill('Valor do carro', '8000000');

    expect(appData.value.asset.value).toEqual(money(8_000_000, 'EUR'));
    expect(goalOverview.value.total).toEqual({ BRL: 0, EUR: 8_000_000 });
  });

  it('asks only for the down payment when paying with an entry', () => {
    render(<GoalPage />);
    choose('Carro');
    fill('Valor do carro', '8000000');

    choose('Com entrada');
    fill('Percentual da entrada', '20');

    expect(appData.value.asset.payment).toEqual({ kind: 'down', percent: 20 });
    expect(goalOverview.value.total).toEqual({ BRL: 0, EUR: 1_600_000 });
    expect(screen.getByText(/Entrada de/).textContent).toContain('16.000,00');
  });

  it('goes back to paying in full', () => {
    render(<GoalPage />);
    choose('Carro');
    fill('Valor do carro', '8000000');
    choose('Com entrada');
    fill('Percentual da entrada', '20');

    choose('À vista');

    expect(appData.value.asset.payment).toEqual({ kind: 'full' });
    expect(goalOverview.value.total.EUR).toBe(8_000_000);
  });

  it('shows an error for an entry out of range and keeps the last valid one', () => {
    render(<GoalPage />);
    choose('Carro');
    fill('Valor do carro', '8000000');
    choose('Com entrada');
    fill('Percentual da entrada', '20');

    fill('Percentual da entrada', '150');

    expect(screen.getByRole('alert').textContent).toContain('entre 0% e 100%');
    expect(appData.value.asset.payment).toEqual({ kind: 'down', percent: 20 });
  });

  it('clears the value of the asset when the field is emptied', () => {
    render(<GoalPage />);
    choose('Carro');
    fill('Valor do carro', '8000000');

    fill('Valor do carro', '');

    expect(appData.value.asset.value).toBeUndefined();
    expect(goalOverview.value.total).toEqual({ BRL: 0, EUR: 0 });
  });

  it('fills the ring with what was saved toward the asset', () => {
    render(<GoalPage />);
    choose('Carro');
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

describe('tab bar', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
  });

  afterEach(cleanup);

  it('names the goal tab after the chosen type', () => {
    render(<TabBar active="summary" />);
    expect(screen.getByText('Viagem')).toBeTruthy();

    updateData((data) => ({ ...data, goal: { type: 'car' } }));
    cleanup();
    render(<TabBar active="summary" />);

    expect(screen.getByText('Carro')).toBeTruthy();
    expect(screen.queryByText('Viagem')).toBeNull();
  });
});
