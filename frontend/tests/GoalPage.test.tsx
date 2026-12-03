import { emptyAppData, withDisplayCurrency } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GoalPage } from '../src/pages/GoalPage';
import { appData, rateState, tripOverview, updateData } from '../src/state/store';

const text = (value: string | null | undefined) => (value ?? '').replace(/ /g, ' ');
const fill = (label: string, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } });

describe('GoalPage', () => {
  beforeEach(() => {
    // Tudo em euros e sem cotação: as contas ficam exatas
    updateData(() => ({
      ...emptyAppData(),
      goal: { type: 'trip' },
      settings: withDisplayCurrency(emptyAppData().settings, 'EUR'),
    }));
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('asks to build the plan when there is no goal yet', () => {
    render(<GoalPage />);

    expect(screen.getByText('Monte o plano abaixo')).toBeTruthy();
  });

  it('builds the goal from a monthly cost and the number of months', () => {
    render(<GoalPage />);

    fireEvent.click(within(screen.getByLabelText('Gastos por mês')).getByText('Gasto'));
    fill('Nome', 'Aluguel');
    fill('Valor por mês', '35000');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar gasto' }));

    // 6 meses x 350 €
    expect(tripOverview.value.goal.total).toEqual({ EUR: 210000 });
    expect(text(screen.getByLabelText('Meta da viagem').textContent)).toContain('€ 2.100,00');

    fireEvent.click(screen.getByRole('button', { name: 'Mais um mês' }));

    expect(tripOverview.value.goal.total.EUR).toBe(245000);
  });

  it('changes a monthly cost from a given month on', () => {
    render(<GoalPage />);
    fireEvent.click(within(screen.getByLabelText('Gastos por mês')).getByText('Gasto'));
    fill('Nome', 'Aluguel');
    fill('Valor por mês', '30000');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar gasto' }));

    fireEvent.click(screen.getByText('Aluguel'));
    fill('A partir do mês', '4');
    fill('Novo valor por mês', '40000');
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar a partir do mês 4' }));

    // 3 x 300 + 3 x 400
    expect(tripOverview.value.goal.total.EUR).toBe(210000);
  });

  it('fills the ring when money goes to the trip fund', () => {
    render(<GoalPage />);
    fireEvent.click(within(screen.getByLabelText('Gastos únicos')).getByText('Gasto'));
    fill('Nome', 'Passagem');
    fill('Valor', '100000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    fireEvent.click(screen.getByRole('button', { name: 'Guardar pra viagem' }));
    fill('Valor', '25000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(appData.value.transactions[0].kind).toBe('saving');
    expect(tripOverview.value.status?.progress).toBe(0.25);
    expect(screen.getByRole('img', { name: '25% da meta' })).toBeTruthy();
  });

  it('adds a percentage reserve on top of the goal', () => {
    render(<GoalPage />);
    fireEvent.click(within(screen.getByLabelText('Gastos únicos')).getByText('Gasto'));
    fill('Nome', 'Seguro');
    fill('Valor', '100000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    fireEvent.click(screen.getByRole('button', { name: '%' }));

    expect(tripOverview.value.goal.total.EUR).toBe(110000);
  });
});
