import {
  createOneOffCost,
  createTripCost,
  emptyAppData,
  money,
  withDisplayCurrency,
  withGoalType,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GoalPage } from '../src/pages/GoalPage';
import { extraRateState, rateState, today, updateData } from '../src/state/store';

const text = (value: string | null | undefined) => (value ?? '').replace(/ /g, ' ');

// 4 meses a 500 € e 1.000 € de passagem: meta de 3.000 €, tudo em euros e sem cotação
function setUp(options: { savedCents: number; type?: 'trip' | 'car'; display?: 'EUR' | 'USD' }) {
  updateData(() => {
    const data = emptyAppData();
    return {
      ...data,
      goal: withGoalType(data.goal, options.type ?? 'trip'),
      settings: withDisplayCurrency(data.settings, options.display ?? 'EUR'),
      trip: {
        ...data.trip,
        months: 4,
        reserve: { kind: 'none' },
        monthlyCosts: [
          createTripCost({ id: 'rent', name: 'Aluguel', amount: money(50000, 'EUR') }),
        ],
        oneOffCosts: [
          createOneOffCost({ id: 'flight', name: 'Passagem', amount: money(100000, 'EUR') }),
        ],
      },
      transactions:
        options.savedCents > 0
          ? [
              {
                id: 'saving',
                kind: 'saving' as const,
                amount: money(options.savedCents, 'EUR'),
                date: today(),
                description: 'Guardado',
                external: false,
              },
            ]
          : [],
    };
  });
  render(<GoalPage />);
  // No cartão Planejar, a simulação fica na aba dela
  const tab = screen.queryByRole('tab', { name: 'Simulação' });
  if (tab) {
    fireEvent.click(tab);
  }
}

const card = () => document.querySelector('[aria-label="Simulação"]');
const result = () => text(card()?.querySelector('.simulation-result')?.textContent);
const typeAmount = (digits: string) =>
  fireEvent.input(screen.getByLabelText('Se eu tivesse'), { target: { value: digits } });

describe('trip simulation card', () => {
  beforeEach(() => {
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('starts with what was saved: months covered and how much is missing', () => {
    // 2.300 = passagem + 2 meses, e sobram 300 dos 500 do 3º
    setUp({ savedCents: 230000 });

    expect(text(card()?.textContent)).toContain('É o que você já guardou.');
    expect(screen.getByLabelText('Se eu tivesse').getAttribute('placeholder')).toBe('2.300,00');
    expect(result()).toContain('Cobre 2 de 4 meses da estadia, e parte do 3º.');
    expect(result()).toContain('Faltam € 700,00 para a meta inteira.');
  });

  it('simulates a typed amount that covers everything and shows what is left', () => {
    setUp({ savedCents: 0 });

    typeAmount('350000');
    expect(text(card()?.textContent)).toContain('Você já guardou € 0,00.');
    expect(result()).toContain('Cobre os 4 meses da estadia.');
    expect(result()).toContain('Sobram € 500,00 depois da meta inteira.');

    fireEvent.click(screen.getByRole('button', { name: 'Voltar para o que você guardou' }));
    expect(result()).toContain('Ainda não cobre nem os gastos únicos');
    expect(screen.queryByRole('button', { name: 'Voltar para o que você guardou' })).toBeNull();
  });

  it('says when the amount is exactly the goal', () => {
    setUp({ savedCents: 300000 });

    expect(result()).toContain('Dá exatamente a meta inteira.');
  });

  it('works when the app is shown in a currency that is not the destination one', () => {
    const rate = { fetchedAt: new Date().toISOString(), source: 'test' };
    rateState.value = {
      loading: false,
      result: { rate: { ...rate, currency: 'EUR', toBrl: 6 }, stale: false },
    };
    extraRateState.value = {
      loading: false,
      result: { rate: { ...rate, currency: 'USD', toBrl: 5 }, stale: false },
    };
    setUp({ savedCents: 230000, display: 'USD' });

    // Faltam 700 euros = R$ 4.200 = 840 dólares
    expect(result()).toContain('Cobre 2 de 4 meses da estadia, e parte do 3º.');
    expect(result()).toContain('Faltam US$ 840,00 para a meta inteira.');
  });

  it('only shows up for a trip goal', () => {
    setUp({ savedCents: 0, type: 'car' });

    expect(card()).toBeNull();
  });
});
