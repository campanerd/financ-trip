import {
  addMonths,
  type CdiHistory,
  createGoalYield,
  money,
  withAssetDeadline,
  withAssetValue,
  yearMonthOf,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GoalPage } from '../src/pages/GoalPage';
import {
  appData,
  cdiNeededSince,
  cdiState,
  createNewGoal,
  deleteGoal,
  fundOf,
  rateState,
  saveGoalYield,
  saveTransaction,
  today,
  updateAsset,
} from '../src/state/store';
import { startWithGoal } from './goals';

const text = (value: string | null | undefined) => (value ?? '').replace(/\u00a0/g, ' ');
const card = () => screen.getByRole('region', { name: 'Rendimento' });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const sheet = () => within(screen.getByRole('dialog'));

const yearAgo = () => {
  const [year, month, day] = today().split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day - 365));
  return date.toISOString().slice(0, 10);
};

const cdi = (): CdiHistory => ({
  since: yearAgo(),
  points: [{ from: yearAgo(), percent: 10 }],
  fetchedAt: new Date().toISOString(),
});

// Meta de R$ 5.000 com R$ 1.000 guardados há exatamente um ano
function setUp(): string {
  const id = startWithGoal('other');
  updateAsset((plan) => withAssetValue(plan, money(500000, 'BRL')));
  saveTransaction({
    id: 's1',
    kind: 'saving',
    amount: money(100000, 'BRL'),
    date: yearAgo(),
    goalId: id,
  });
  return id;
}

beforeEach(() => {
  rateState.value = { loading: false };
  cdiState.value = { loading: false, history: cdi() };
});

afterEach(cleanup);

describe('goal yield', () => {
  it('starts without a rate, and nothing changes', () => {
    const id = setUp();
    render(<GoalPage />);

    expect(card().textContent).toContain('Informe a taxa');
    expect(fundOf(id)).toEqual({ BRL: 100000 });
    expect(cdiNeededSince.value).toBeUndefined();
  });

  it('counts the yield since each saving once the rate is given', () => {
    const id = setUp();
    render(<GoalPage />);

    click('Informar taxa');
    expect((sheet().getByLabelText('Percentual do CDI') as HTMLInputElement).value).toBe('100');
    fireEvent.click(sheet().getByRole('button', { name: 'Salvar' }));

    expect(appData.value.goals[0].yield).toEqual({ kind: 'cdi', percent: 100 });
    expect(fundOf(id)).toEqual({ BRL: 110000 });
    expect(cdiNeededSince.value).toBe(yearAgo());
    expect(text(card().textContent)).toContain('100% do CDI (hoje, 10% ao ano)');
    expect(text(card().textContent)).toContain('RendeuR$ 100,00');
    // O que falta para a meta já conta o rendimento
    expect(text(screen.getByRole('region', { name: 'Meta' }).textContent)).toContain('R$ 3.900,00');
  });

  it('shows how much the fund should have by the deadline', () => {
    const id = setUp();
    saveGoalYield(id, createGoalYield('annual', 10), 'start');
    const deadline = addMonths(yearMonthOf(today()), 12);
    updateAsset((plan) => withAssetDeadline(plan, deadline));
    render(<GoalPage />);

    // 1.100 rendendo 10% em mais um ano
    expect(text(card().textContent)).toContain('deve ter R$ 1.210,00 sem guardar mais nada');
    expect(screen.getByRole('tabpanel').textContent).toContain('contando o rendimento');
  });

  it('adjusts the balance to what the bank shows, without touching the month', () => {
    const id = setUp();
    saveGoalYield(id, createGoalYield('annual', 10), 'start');
    render(<GoalPage />);

    click('Ajustar saldo');
    fireEvent.input(sheet().getByLabelText('Quanto o banco mostra hoje'), {
      target: { value: '1.085,50' },
    });
    fireEvent.click(sheet().getByRole('button', { name: 'Ajustar' }));

    expect(fundOf(id)).toEqual({ BRL: 108550 });
    expect(text(card().textContent)).toContain('RendeuR$ 85,50');
    expect(appData.value.transactions).toHaveLength(1);
  });

  it('keeps what was earned when the rate changes from today', () => {
    const id = setUp();
    saveGoalYield(id, createGoalYield('annual', 10), 'start');
    render(<GoalPage />);

    click('Mudar taxa');
    fireEvent.click(sheet().getByRole('button', { name: 'Não rende' }));
    fireEvent.click(sheet().getByRole('button', { name: 'Salvar' }));

    expect(appData.value.goals[0].yield).toBeUndefined();
    expect(fundOf(id)).toEqual({ BRL: 110000 });
  });

  it('says it is waiting for the CDI instead of showing a wrong rate', () => {
    const id = setUp();
    cdiState.value = { loading: false, error: 'sem internet' };
    saveGoalYield(id, createGoalYield('cdi', 100), 'start');
    render(<GoalPage />);

    expect(card().textContent).toContain('Ainda não deu para buscar o CDI');
    expect(fundOf(id)).toEqual({ BRL: 100000 });
  });

  it('gives back what was earned too when the goal is deleted', () => {
    const id = setUp();
    saveGoalYield(id, createGoalYield('annual', 10), 'start');
    deleteGoal(id, { kind: 'balance', date: today() });

    const withdrawal = appData.value.transactions.find((item) => item.kind === 'withdrawal');
    expect(withdrawal?.amount).toEqual(money(110000, 'BRL'));
  });

  it('takes what was earned to the other goal', () => {
    const id = setUp();
    saveGoalYield(id, createGoalYield('annual', 10), 'start');
    const other = createNewGoal({ type: 'car' });
    deleteGoal(id, { kind: 'goal', goalId: other });

    expect(fundOf(other)).toEqual({ BRL: 110000 });
  });
});
