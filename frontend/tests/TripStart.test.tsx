import {
  addMonths,
  createOneOffCost,
  createTripCost,
  defaultTripPlan,
  money,
  type TripPlan,
  yearMonthOf,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TransactionSheet } from '../src/components/TransactionSheet';
import { GoalPage } from '../src/pages/GoalPage';
import { SummaryPage } from '../src/pages/SummaryPage';
import {
  appData,
  beginTrip,
  createNewGoal,
  fundOf,
  rateState,
  saveRecurringItem,
  saveTransaction,
  today,
} from '../src/state/store';
import { startWithGoal } from './goals';

const month = () => yearMonthOf(today());
const text = (value: string | null | undefined) => (value ?? '').replace(/\u00a0/g, ' ');
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const sheet = () => within(screen.getByRole('dialog', { name: 'Começar a viagem' }));

// Viagem de 3 meses com R$ 3.000 na caixinha, aluguel, passagem, conta de casa e salário
function setUp(changes: Partial<TripPlan> = {}): string {
  const id = startWithGoal('trip', {
    trip: {
      ...defaultTripPlan,
      destination: 'Bragança',
      months: 3,
      departureMonth: month(),
      monthlyCosts: [createTripCost({ id: 'c1', name: 'Quarto', amount: money(80000, 'BRL') })],
      oneOffCosts: [
        createOneOffCost({ id: 'o1', name: 'Passagem', amount: money(200000, 'BRL') }),
        createOneOffCost({ id: 'o2', name: 'Seguro', amount: money(50000, 'BRL') }),
      ],
      confirmed: true,
      ...changes,
    },
  });
  saveTransaction({
    id: 's1',
    kind: 'saving',
    amount: money(300000, 'BRL'),
    date: today(),
    goalId: id,
  });
  const lastMonth = addMonths(month(), -1);
  saveRecurringItem({
    id: 'home',
    kind: 'expense',
    amount: money(10000, 'BRL'),
    description: 'Internet de casa',
    dayOfMonth: 31,
    startMonth: lastMonth,
  });
  saveRecurringItem({
    id: 'job',
    kind: 'income',
    amount: money(500000, 'BRL'),
    description: 'Salário',
    dayOfMonth: 31,
    startMonth: lastMonth,
  });
  return id;
}

const recurring = (id: string) => appData.value.recurringItems.find((item) => item.id === id);

beforeEach(() => {
  rateState.value = { loading: false };
});

afterEach(cleanup);

describe('starting the trip', () => {
  it('invites on the summary from the departure month on, and applies the choices', () => {
    const id = setUp();
    render(<SummaryPage />);

    click('Revisar e começar');
    expect(text(sheet().getByLabelText('Volta para o saldo do mês').textContent)).toContain(
      'R$ 3.000,00',
    );
    expect(sheet().getByLabelText('Viram contas fixas').textContent).toContain('Quarto');
    fireEvent.click(sheet().getByRole('checkbox', { name: /Passagem/ }));
    fireEvent.click(sheet().getByRole('checkbox', { name: /Salário/ }));
    fireEvent.click(sheet().getByRole('button', { name: 'Começar a viagem' }));

    expect(fundOf(id)).toEqual({});
    const expenses = appData.value.transactions.filter((item) => item.kind === 'expense');
    expect(expenses.map((item) => item.description)).toEqual(['Seguro']);
    expect(recurring('home')?.endMonth).toBe(addMonths(month(), -1));
    expect(recurring('job')?.endMonth).toBe(addMonths(month(), -1));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Chegou a hora da viagem')).toBeNull();
    expect(screen.getByRole('button', { name: 'Abrir a viagem' }).textContent).toContain(
      'Mês 1 de 3',
    );
  });

  it('does not invite before the departure month, but can start from the trip screen', () => {
    setUp({ departureMonth: addMonths(month(), 2) });
    const summary = render(<SummaryPage />);
    expect(screen.queryByText('Chegou a hora da viagem')).toBeNull();
    summary.unmount();

    render(<GoalPage />);
    click('Começar a viagem');
    fireEvent.click(sheet().getByRole('button', { name: 'Começar a viagem' }));
    expect(screen.getByRole('region', { name: 'Viagem em andamento' }).textContent).toContain(
      'Tudo pronto para a ida',
    );
  });

  it('asks for the departure month first', () => {
    setUp({ departureMonth: undefined });
    render(<GoalPage />);
    expect(
      (screen.getByRole('button', { name: 'Começar a viagem' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getByText(/Informe antes o mês da ida/)).toBeTruthy();
  });

  it('leaves the plan only for reading', () => {
    setUp();
    beginTrip({ keptIncomeIds: ['job'], oneOffIds: [] });
    render(<GoalPage />);

    expect(screen.getByRole('img', { name: 'Mês 1 de 3' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Plano da viagem' }).textContent).toContain('Quarto');
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Planejar' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Rendimento' })).toBeNull();
  });
});

describe('saving after the trip started', () => {
  const save = (id: string) =>
    saveTransaction({ id, kind: 'saving', amount: money(1000, 'BRL'), date: today() });
  const goalOf = (id: string) => appData.value.transactions.find((item) => item.id === id)?.goalId;

  it('goes to another goal, and never to the trip', () => {
    const trip = setUp();
    beginTrip({ keptIncomeIds: [], oneOffIds: [] });
    save('alone');
    expect(goalOf('alone')).toBeUndefined();

    // A meta nova fica com o que foi guardado enquanto não havia onde guardar
    const car = createNewGoal({ type: 'car' });
    expect(goalOf('alone')).toBe(car);
    save('next');
    expect(goalOf('next')).toBe(car);
    expect(fundOf(trip)).toEqual({});
  });

  it('does not offer the trip in the form', () => {
    setUp();
    createNewGoal({ type: 'car' });
    createNewGoal({ type: 'property' });
    beginTrip({ keptIncomeIds: [], oneOffIds: [] });
    render(<TransactionSheet defaultKind="saving" defaultDate={today()} onClose={() => {}} />);

    const options = within(screen.getByRole('group', { name: 'Meta' })).getAllByRole('button');
    expect(options.map((item) => item.textContent)).toEqual(['Carro', 'Imóvel']);
  });
});
