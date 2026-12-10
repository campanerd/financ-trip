import {
  addMonths,
  createTripCost,
  emptyAppData,
  money,
  withAssetValue,
  withDisplayCurrency,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SummaryPage } from '../src/pages/SummaryPage';
import { openGoalId, route } from '../src/router';
import {
  appData,
  rateState,
  saveTransaction,
  savePlannedEntry,
  saveTripCost,
  today,
  updateAsset,
  upcomingIncome,
} from '../src/state/store';
import { startWithGoal } from './goals';

const thisMonth = () => today().slice(0, 7);

describe('SummaryPage', () => {
  beforeEach(() => {
    startWithGoal('trip', { settings: withDisplayCurrency(emptyAppData().settings, 'EUR') });
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('invites to build the plan when there is no goal', () => {
    render(<SummaryPage />);

    expect(screen.getByText('Monte o plano da viagem')).toBeTruthy();
  });

  it('shows how much is missing for the trip and opens the trip page', () => {
    saveTripCost(createTripCost({ id: 'rent', name: 'Aluguel', amount: money(50000, 'EUR') }));
    render(<SummaryPage />);

    expect(screen.getByText('Falta para a viagem')).toBeTruthy();
    expect(screen.getByLabelText('€ 3.000,00')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir a viagem' }));

    expect(route.value).toBe('goals');
    expect(openGoalId.value).toBe(appData.value.goals[0].id);
  });

  it('follows the goal type in the texts and in the amount', () => {
    startWithGoal('car', { settings: withDisplayCurrency(emptyAppData().settings, 'EUR') });
    updateAsset((plan) => withAssetValue(plan, money(4000000, 'EUR')));
    render(<SummaryPage />);

    expect(screen.getByText('Falta para o carro')).toBeTruthy();
    expect(screen.getByLabelText('€ 40.000,00')).toBeTruthy();
    expect(screen.queryByText('Falta para a viagem')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir o carro' }));

    expect(route.value).toBe('goals');
  });

  it('shows the available balance outside the trip fund', () => {
    const date = today();
    saveTransaction({ id: 'a', kind: 'income', amount: money(100000, 'EUR'), date });
    saveTransaction({ id: 'b', kind: 'saving', amount: money(30000, 'EUR'), date });
    render(<SummaryPage />);

    expect(screen.getByLabelText('€ 700,00')).toBeTruthy();
  });

  it('counts planned income, including entries after this month', () => {
    savePlannedEntry({
      id: 'p1',
      kind: 'income',
      amount: money(20000, 'EUR'),
      dueDate: `${thisMonth()}-28`,
    });
    savePlannedEntry({
      id: 'p2',
      kind: 'income',
      amount: money(5000, 'EUR'),
      dueDate: `${addMonths(thisMonth(), 2)}-10`,
    });

    expect(upcomingIncome(appData.value, thisMonth())).toEqual({ EUR: 25000 });
  });

  it('opens the transaction sheet with the chosen kind from the quick actions', () => {
    render(<SummaryPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(screen.getByRole('dialog', { name: 'Novo lançamento' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar', pressed: true })).toBeTruthy();
  });
});
