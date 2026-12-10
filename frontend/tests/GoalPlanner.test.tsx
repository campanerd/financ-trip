import {
  addMonths,
  createOneOffCost,
  emptyAppData,
  money,
  withAssetValue,
  withDepartureMonth,
  withDisplayCurrency,
  yearMonthOf,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GoalPage } from '../src/pages/GoalPage';
import { rateState, today, updateData } from '../src/state/store';

const thisMonth = () => yearMonthOf(today());
const tabNames = () => screen.queryAllByRole('tab').map((tab) => tab.textContent);
const panel = () => screen.getByRole('tabpanel');

// Viagem de 4.000 € (um gasto único), com ou sem mês da ida e com o valor já guardado
function setUpTrip(options: { departure?: string; savedCents?: number }) {
  updateData(() => {
    const data = emptyAppData();
    return {
      ...data,
      goal: { type: 'trip' },
      settings: withDisplayCurrency(data.settings, 'EUR'),
      trip: {
        ...withDepartureMonth(data.trip, options.departure),
        reserve: { kind: 'none' },
        oneOffCosts: [
          createOneOffCost({ id: 'flight', name: 'Passagem', amount: money(400000, 'EUR') }),
        ],
      },
      transactions: options.savedCents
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
}

describe('goal planner card', () => {
  beforeEach(() => {
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('joins how much to save by the deadline, the projection and the simulation, starting on the first', () => {
    setUpTrip({ departure: addMonths(thisMonth(), 3) });

    expect(screen.getByRole('region', { name: 'Planejar' })).toBeTruthy();
    expect(tabNames()).toEqual(['Prazo', 'Projeção', 'Simulação']);
    expect(screen.getByRole('tab', { name: 'Prazo' }).getAttribute('aria-selected')).toBe('true');
    expect(panel().textContent).toContain('guarde');
  });

  it('shows one calculation at a time', () => {
    setUpTrip({ departure: addMonths(thisMonth(), 3) });

    fireEvent.click(screen.getByRole('tab', { name: 'Projeção' }));

    expect(panel().getAttribute('aria-label')).toBe('Projeção');
    expect(screen.getByLabelText('Guardando por mês')).toBeTruthy();
    expect(screen.queryByLabelText('Se eu tivesse')).toBeNull();
    expect(document.querySelector('.saving-advice')).toBeNull();
  });

  it('leaves out how much to save when there is no deadline', () => {
    setUpTrip({});

    expect(tabNames()).toEqual(['Projeção', 'Simulação']);
  });

  it('keeps only the simulation once the goal is reached, without tabs', () => {
    setUpTrip({ savedCents: 400000 });

    expect(tabNames()).toEqual([]);
    expect(panel().getAttribute('aria-label')).toBe('Simulação');
  });

  it('has no simulation for a goal that is not a trip', () => {
    updateData(() => {
      const data = emptyAppData();
      return {
        ...data,
        goal: { type: 'car' },
        assets: { ...data.assets, car: withAssetValue(data.assets.car, money(400000, 'BRL')) },
      };
    });
    render(<GoalPage />);

    expect(tabNames()).toEqual([]);
    expect(panel().getAttribute('aria-label')).toBe('Projeção');
  });
});
