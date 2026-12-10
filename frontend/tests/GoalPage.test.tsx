import {
  addMonths,
  createOneOffCost,
  emptyAppData,
  money,
  withDepartureMonth,
  withDisplayCurrency,
  yearMonthOf,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GoalPage } from '../src/pages/GoalPage';
import { appData, rateState, today, tripOverview } from '../src/state/store';
import { startWithGoal } from './goals';

const text = (value: string | null | undefined) => (value ?? '').replace(/ /g, ' ');
const fill = (label: string, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } });

describe('GoalPage', () => {
  beforeEach(() => {
    // Tudo em euros e sem cotação: as contas ficam exatas
    startWithGoal('trip', { settings: withDisplayCurrency(emptyAppData().settings, 'EUR') });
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

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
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

describe('GoalPage: how much to save per month', () => {
  const thisMonth = () => yearMonthOf(today());

  // Meta de 4.000 € em gastos únicos, com a ida no mês dado (ou sem mês) e o que já foi guardado
  function setUp(departure: string | undefined, savedCents = 0) {
    const data = emptyAppData();
    startWithGoal('trip', {
      settings: withDisplayCurrency(data.settings, 'EUR'),
      trip: {
        ...withDepartureMonth(data.trip, departure),
        reserve: { kind: 'none' },
        oneOffCosts: [
          createOneOffCost({ id: 'flight', name: 'Passagem', amount: money(400000, 'EUR') }),
        ],
      },
      transactions:
        savedCents > 0
          ? [
              {
                id: 'saved',
                kind: 'saving',
                amount: money(savedCents, 'EUR'),
                date: today(),
                description: 'Guardado',
                external: false,
              },
            ]
          : [],
    });
    render(<GoalPage />);
  }

  const advice = () => text(document.querySelector('.saving-advice')?.textContent);

  beforeEach(() => {
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('shows how much to save each month, counting this month and the month of the trip', () => {
    setUp(addMonths(thisMonth(), 3));

    // Este mês e os 3 seguintes: 4 meses, 4.000 ÷ 4
    expect(advice()).toContain('guarde € 1.000,00 por mês (4 meses)');
  });

  it('only divides what is still missing', () => {
    setUp(addMonths(thisMonth(), 3), 100000);

    expect(advice()).toContain('guarde € 750,00 por mês (4 meses)');
  });

  it('has a single month to save when the trip is this month', () => {
    setUp(thisMonth());

    expect(advice()).toContain('guarde € 4.000,00 por mês (1 mês)');
  });

  it('says nothing when the month of the trip was not filled in', () => {
    setUp(undefined);

    expect(document.querySelector('.saving-advice')).toBeNull();
  });

  it('says the month has passed when it is behind and money is still missing', () => {
    setUp(addMonths(thisMonth(), -1));

    expect(advice()).toContain('já passou e ainda falta juntar');
  });

  it('says nothing once the goal is reached', () => {
    setUp(addMonths(thisMonth(), 3), 400000);

    expect(screen.getByText('Meta batida!')).toBeTruthy();
    expect(document.querySelector('.saving-advice')).toBeNull();
  });
});
