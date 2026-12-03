import { emptyAppData, withDestination, withGoalType, withReserve } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GoalPage } from '../src/pages/GoalPage';
import { rateState, updateData } from '../src/state/store';

const planCard = (name: string) => screen.getByRole('region', { name });
const comesBefore = (first: Element, second: Element) =>
  !!(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

// Viagem com destino e reserva: o plano já está configurado
const configureTrip = () =>
  updateData((data) => ({
    ...data,
    trip: withReserve(withDestination(data.trip, 'Bragança'), { kind: 'percent', percent: 10 }),
  }));

const chooseCar = () => updateData((data) => ({ ...data, goal: withGoalType(data.goal, 'car') }));

describe('plan card of the goal', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('opens on top, with its fields, while the plan is still empty', () => {
    render(<GoalPage />);

    const plan = planCard('Plano da viagem');
    expect(screen.getByRole('textbox', { name: 'Destino (opcional)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fechar' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(comesBefore(plan, planCard('Gastos por mês'))).toBe(true);
  });

  it('opens collapsed at the end, with a summary, once the plan is configured', () => {
    configureTrip();
    render(<GoalPage />);

    const plan = planCard('Plano da viagem');
    expect(screen.getByText('Bragança · € · 6 meses · reserva de 10%')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Destino (opcional)' })).toBeNull();
    expect(comesBefore(planCard('Como a meta é calculada'), plan)).toBe(true);
  });

  it('opens the fields on Editar and collapses them again on Fechar', () => {
    configureTrip();
    render(<GoalPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByRole('textbox', { name: 'Destino (opcional)' })).toBeTruthy();
    expect(screen.queryByText('Bragança · € · 6 meses · reserva de 10%')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('textbox', { name: 'Destino (opcional)' })).toBeNull();
  });

  it('keeps the summary in step with the plan', () => {
    configureTrip();
    render(<GoalPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais um mês' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(screen.getByText('Bragança · € · 7 meses · reserva de 10%')).toBeTruthy();
  });

  it('does not collapse or move while the first values are typed', () => {
    chooseCar();
    render(<GoalPage />);

    fireEvent.input(screen.getByLabelText('Valor do carro'), { target: { value: '5000000' } });

    const plan = planCard('Plano da meta');
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeTruthy();
    expect(comesBefore(plan, planCard('Custos extras'))).toBe(true);
  });

  it('summarizes the plan of a car', () => {
    chooseCar();
    render(<GoalPage />);
    fireEvent.input(screen.getByLabelText('Valor do carro'), { target: { value: '5000000' } });
    cleanup();

    render(<GoalPage />);

    expect(screen.getByText(/50\.000,00 · à vista/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeTruthy();
  });

  it('counts a trip with only a destination as configured', () => {
    updateData((data) => ({ ...data, trip: withDestination(data.trip, 'Testal') }));
    render(<GoalPage />);

    expect(screen.getByText('Testal · € · 6 meses')).toBeTruthy();
    expect(comesBefore(planCard('Como a meta é calculada'), planCard('Plano da viagem'))).toBe(
      true,
    );
  });

  it('moves the plan to the end, collapsed, when it is closed', () => {
    render(<GoalPage />);

    fireEvent.input(screen.getByLabelText('Destino (opcional)'), { target: { value: 'Testal' } });
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(screen.getByText('Testal · € · 6 meses')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeTruthy();
    expect(comesBefore(planCard('Como a meta é calculada'), planCard('Plano da viagem'))).toBe(
      true,
    );
  });

  it('stays at the end when it is opened and closed again', () => {
    configureTrip();
    render(<GoalPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(screen.getByRole('button', { name: 'Editar' })).toBeTruthy();
    expect(comesBefore(planCard('Como a meta é calculada'), planCard('Plano da viagem'))).toBe(
      true,
    );
  });
});
