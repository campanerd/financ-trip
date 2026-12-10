import {
  createOneOffCost,
  emptyAppData,
  goalFund,
  money,
  summarizeMonth,
  withDisplayCurrency,
  yearMonthOf,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GoalsPage } from '../src/pages/GoalsPage';
import { SummaryPage } from '../src/pages/SummaryPage';
import { navigate, openGoalId, route } from '../src/router';
import {
  appData,
  createNewGoal,
  goalOverviews,
  mainGoal,
  rateState,
  saveTransaction,
  today,
  updateData,
} from '../src/state/store';
import { startWithGoal } from './goals';

const text = (value: string | null | undefined) => (value ?? '').replace(/\u00a0/g, ' ');
const fill = (label: string, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const sheet = () => within(screen.getByRole('dialog'));
const euros = () => withDisplayCurrency(emptyAppData().settings, 'EUR');
const fund = (goalId: string) => goalFund(appData.value.transactions, goalId);

const save = (goalId: string | undefined, cents: number) =>
  saveTransaction({
    id: `s${cents}`,
    kind: 'saving',
    amount: money(cents, 'EUR'),
    date: today(),
    goalId,
  });

// Abre a aba Metas (na lista ou numa meta) e desenha a tela
function open(goalId?: string) {
  navigate('goals', goalId);
  render(<GoalsPage />);
}

beforeEach(() => {
  rateState.value = { loading: false };
});

afterEach(() => {
  cleanup();
  navigate('summary');
});

describe('goals list', () => {
  it('starts with the choice of the first goal and opens it once chosen', () => {
    updateData(() => ({ ...emptyAppData(), settings: euros() }));
    open();

    expect(screen.getByRole('heading', { name: 'Qual é a sua meta?' })).toBeTruthy();
    click('Carro');

    expect(appData.value.goals.map((goal) => goal.type)).toEqual(['car']);
    expect(route.value).toBe('goals');
    expect(openGoalId.value).toBe(appData.value.goals[0].id);
    expect(screen.getByLabelText('Valor do carro')).toBeTruthy();
  });

  it('gives the money saved before any goal to the first one', () => {
    updateData(() => ({ ...emptyAppData(), settings: euros() }));
    save(undefined, 50000);

    const id = createNewGoal({ type: 'trip' });

    expect(fund(id)).toEqual({ EUR: 50000 });
  });

  it('lists each goal with how much is missing, and opens it', () => {
    const tripId = startWithGoal('trip', { settings: euros() });
    updateData((data) => ({
      ...data,
      trip: {
        ...data.trip,
        reserve: { kind: 'none' },
        oneOffCosts: [
          createOneOffCost({ id: 'flight', name: 'Passagem', amount: money(400000, 'EUR') }),
        ],
      },
    }));
    createNewGoal({ type: 'other', name: 'Fim de ano' });
    save(tripId, 100000);
    open();

    const list = within(screen.getByRole('region', { name: 'Suas metas' }));
    expect(text(list.getByRole('button', { name: /Viagem/ }).textContent)).toContain(
      'Falta € 3.000,00',
    );
    expect(list.getByRole('button', { name: /Fim de ano/ }).textContent).toContain('Monte o plano');

    fireEvent.click(list.getByRole('button', { name: /Fim de ano/ }));

    expect(openGoalId.value).toBe(appData.value.goals[1].id);
    expect(screen.getByLabelText('Valor da meta')).toBeTruthy();
  });

  it('lists the main goal first, then the closest to 100%, and goals without a plan last', () => {
    startWithGoal('trip', { settings: euros() });
    const valued = (type: 'car' | 'other', cents: number, saved: number) => {
      const id = createNewGoal({ type, name: type === 'other' ? 'Fim de ano' : undefined });
      updateData((data) => ({
        ...data,
        goals: data.goals.map((goal) =>
          goal.id === id && goal.type !== 'trip'
            ? { ...goal, plan: { ...goal.plan, value: money(cents, 'EUR') } }
            : goal,
        ),
      }));
      save(id, saved);
    };
    createNewGoal({ type: 'property' });
    valued('car', 100000, 50000);
    valued('other', 100000, 80000);

    expect(goalOverviews.value.map(({ goal }) => goal.type)).toEqual([
      'trip',
      'other',
      'car',
      'property',
    ]);
  });

  it('offers only the types still free: one trip, one car, one property, any free goal', () => {
    startWithGoal('trip');
    createNewGoal({ type: 'car' });
    open();

    click('Meta');

    const options = sheet()
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(options).toContain('Imóvel');
    expect(options).toContain('Outra');
    expect(options).not.toContain('Viagem');
    expect(options).not.toContain('Carro');
  });

  it('asks a name for a free goal', () => {
    startWithGoal('trip');
    open();

    click('Meta');
    fireEvent.click(sheet().getByRole('button', { name: 'Outra' }));
    click('Criar meta');
    expect(screen.getByRole('alert').textContent).toContain('Dê um nome');

    fill('Nome da meta', 'Fim de ano');
    click('Criar meta');

    expect(appData.value.goals[1]).toMatchObject({ type: 'other', name: 'Fim de ano' });
    expect(openGoalId.value).toBe(appData.value.goals[1].id);
  });
});

describe('saving and withdrawing per goal', () => {
  let tripId: string;
  let carId: string;

  beforeEach(() => {
    tripId = startWithGoal('trip', { settings: euros() });
    carId = createNewGoal({ type: 'car' });
  });

  it('saves into the goal of the screen, and lets another goal be chosen', () => {
    open(carId);

    click('Guardar');
    expect(sheet().getByRole('button', { name: 'Carro' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fill('Valor', '20000');
    click('Salvar');

    expect(fund(carId)).toEqual({ EUR: 20000 });
    expect(fund(tripId)).toEqual({});

    click('Guardar');
    fireEvent.click(sheet().getByRole('button', { name: 'Viagem' }));
    fill('Valor', '5000');
    click('Salvar');

    expect(fund(tripId)).toEqual({ EUR: 5000 });
  });

  it('saves into the main goal when none is chosen', () => {
    saveTransaction({ id: 'x', kind: 'saving', amount: money(100, 'EUR'), date: today() });

    expect(fund(mainGoal.value!.id)).toEqual({ EUR: 100 });
  });

  it('withdraws up to what is in the fund, back to the month', () => {
    save(carId, 30000);
    open(carId);

    click('Resgatar');
    expect(text(sheet().getByText(/Na caixinha/).textContent)).toContain('€ 300,00');
    fill('Valor', '40000');
    click('Salvar');
    expect(screen.getByRole('alert').textContent).toContain('Na caixinha só tem');

    fill('Valor', '10000');
    click('Salvar');

    expect(fund(carId)).toEqual({ EUR: 20000 });
    // Guardou 300 e resgatou 100 no mês: conta como 200 guardados
    expect(summarizeMonth(appData.value.transactions, yearMonthOf(today())).saved).toEqual({
      EUR: 20000,
    });
  });

  it('only offers to withdraw when there is money in the fund', () => {
    open(carId);

    expect(screen.queryByRole('button', { name: 'Resgatar' })).toBeNull();
  });
});

describe('the goal itself', () => {
  let tripId: string;
  let carId: string;

  beforeEach(() => {
    tripId = startWithGoal('trip', { settings: euros() });
    carId = createNewGoal({ type: 'car' });
    save(carId, 30000);
  });

  it('returns the money to the month when a goal is deleted', () => {
    open(carId);

    click(/Excluir meta/);
    expect(text(sheet().getByText(/Na caixinha/).textContent)).toContain('€ 300,00');
    fireEvent.click(sheet().getByRole('button', { name: 'Excluir meta' }));

    expect(appData.value.goals.map((goal) => goal.id)).toEqual([tripId]);
    expect(fund(carId)).toEqual({});
    expect(appData.value.transactions.at(-1)).toMatchObject({
      kind: 'withdrawal',
      amount: money(30000, 'EUR'),
    });
    expect(openGoalId.value).toBeUndefined();
  });

  it('can move the money to another goal instead', () => {
    open(carId);

    click(/Excluir meta/);
    fireEvent.click(sheet().getByLabelText(/^Viagem/));
    fireEvent.click(sheet().getByRole('button', { name: 'Excluir meta' }));

    expect(fund(tripId)).toEqual({ EUR: 30000 });
  });

  it('stars a goal as the main one, shown first in the summary', () => {
    open(carId);

    click(/Tornar principal/);
    expect(mainGoal.value?.id).toBe(carId);
    cleanup();

    navigate('summary');
    render(<SummaryPage />);

    expect(screen.getByRole('button', { name: 'Abrir o carro' }).textContent).toContain('Carro');
    const others = within(screen.getByRole('region', { name: 'Outras metas' }));
    expect(others.getByRole('button', { name: /Viagem/ })).toBeTruthy();
  });
});
