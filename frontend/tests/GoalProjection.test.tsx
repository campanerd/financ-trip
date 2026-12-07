import {
  addMonths,
  createOneOffCost,
  emptyAppData,
  money,
  withDepartureMonth,
  withDisplayCurrency,
  yearMonthOf,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { formatShortMonth } from '../src/format';
import { GoalPage } from '../src/pages/GoalPage';
import { rateState, today, updateData } from '../src/state/store';

const thisMonth = () => yearMonthOf(today());
const text = (value: string | null | undefined) => (value ?? '').replace(/ /g, ' ');

// Meta de 4.000 € (um gasto único, sem reserva), com a ida no mês dado e guardados nos meses dados.
// `monthsAgo` 1 = mês passado. Tudo em euros e sem cotação: as contas ficam exatas.
function setUp(options: {
  departure?: string;
  savings?: { monthsAgo: number; cents: number; external?: boolean }[];
}) {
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
      transactions: (options.savings ?? []).map((saving, index) => ({
        id: `saving-${index}`,
        kind: 'saving' as const,
        amount: money(saving.cents, 'EUR'),
        date: `${addMonths(thisMonth(), -saving.monthsAgo)}-10`,
        description: 'Guardado',
        external: saving.external ?? false,
      })),
    };
  });
  render(<GoalPage />);
}

const card = () => document.querySelector('[aria-label="Projeção"]');
const result = () => text(card()?.querySelector('.projection-result')?.textContent);
const typeAmount = (digits: string) =>
  fireEvent.input(screen.getByLabelText('Guardando por mês'), { target: { value: digits } });

describe('goal projection', () => {
  beforeEach(() => {
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('projects the month the goal is reached from the average of the complete months', () => {
    // Há 2 meses 300 e no mês passado 600: média de 450. Faltam 3.100 (4.000 - 900): 7 meses
    setUp({
      savings: [
        { monthsAgo: 2, cents: 30000 },
        { monthsAgo: 1, cents: 60000 },
      ],
    });

    expect(text(card()?.textContent)).toContain('Média dos seus meses: € 450,00');
    expect(result()).toContain('Guardando € 450,00 por mês');
    expect(result()).toContain(`bate em ${formatShortMonth(addMonths(thisMonth(), 6))} (7 meses)`);
  });

  it('does not count this month, nor money the person already had saved, in the average', () => {
    setUp({
      savings: [
        { monthsAgo: 1, cents: 50000 },
        { monthsAgo: 0, cents: 90000 },
        { monthsAgo: 3, cents: 100000, external: true },
      ],
    });

    expect(text(card()?.textContent)).toContain('Média dos seus meses: € 500,00');
  });

  it('simulates another amount without touching the average, and goes back to it', () => {
    setUp({ savings: [{ monthsAgo: 1, cents: 50000 }] });

    // Faltam 3.500; guardando 1.000 por mês: 4 meses
    typeAmount('100000');
    expect(result()).toContain('Guardando € 1.000,00 por mês');
    expect(result()).toContain('(4 meses)');

    fireEvent.click(screen.getByRole('button', { name: 'Usar a média' }));
    expect(result()).toContain('Guardando € 500,00 por mês');
    expect(screen.queryByRole('button', { name: 'Usar a média' })).toBeNull();
  });

  it('compares with the deadline: before, on time and after', () => {
    setUp({ departure: addMonths(thisMonth(), 5), savings: [{ monthsAgo: 1, cents: 50000 }] });

    // Faltam 3.500: com 1.000 por mês, 4 meses (o prazo está a 6 contando este mês)
    typeAmount('100000');
    expect(result()).toContain(
      `2 meses antes do prazo (${formatShortMonth(addMonths(thisMonth(), 5))})`,
    );

    // Com 700 por mês, 5 meses
    typeAmount('70000');
    expect(result()).toContain('1 mês antes do prazo');

    // Com 580 por mês, 7 meses: passa 1 mês do prazo
    typeAmount('58000');
    expect(result()).toContain('1 mês depois do prazo');

    // Com 3.500 por mês, 1 mês só
    typeAmount('350000');
    expect(result()).toContain('(1 mês)');
  });

  it('says when the goal lands in the month of the deadline', () => {
    setUp({ departure: addMonths(thisMonth(), 3), savings: [{ monthsAgo: 1, cents: 50000 }] });

    // Faltam 3.500; 875 por mês: 4 meses, o último é o do prazo
    typeAmount('87500');

    expect(result()).toContain('No mês do prazo');
  });

  it('asks for a value to simulate when nothing has been saved yet', () => {
    setUp({});

    expect(text(card()?.textContent)).toContain('não há média');
    expect(result()).toBe('');

    typeAmount('100000');
    expect(result()).toContain('(4 meses)');
  });

  it('gives up on a date more than 50 years away', () => {
    setUp({});

    typeAmount('1');

    expect(result()).toContain('mais de 50 anos');
  });

  it('is hidden when the goal was reached', () => {
    setUp({ savings: [{ monthsAgo: 1, cents: 400000 }] });

    expect(card()).toBeNull();
  });

  it('is hidden when there is no goal yet', () => {
    updateData(() => ({ ...emptyAppData(), goal: { type: 'trip' } }));
    render(<GoalPage />);

    expect(card()).toBeNull();
  });
});
