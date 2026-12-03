import {
  confirmPlan,
  emptyAppData,
  withDestination,
  withGoalType,
  withReserve,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GoalPage } from '../src/pages/GoalPage';
import { appData, rateState, updateData } from '../src/state/store';

const planCard = (name: string) => screen.getByRole('region', { name });
const comesBefore = (first: Element, second: Element) =>
  !!(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
const planIsAtEnd = (name: string) =>
  comesBefore(planCard('Como a meta é calculada'), planCard(name));
const button = (name: string) => screen.queryByRole('button', { name });

// Viagem com destino e reserva, já confirmada
const confirmTrip = () =>
  updateData((data) => ({
    ...data,
    trip: confirmPlan(
      withReserve(withDestination(data.trip, 'Bragança'), { kind: 'percent', percent: 10 }),
    ),
  }));

const chooseCar = () => updateData((data) => ({ ...data, goal: withGoalType(data.goal, 'car') }));

describe('plan card of the goal', () => {
  beforeEach(() => {
    updateData(() => ({ ...emptyAppData(), goal: { type: 'trip' } }));
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('opens on top, with its fields and only Confirmar to close it, before it is confirmed', () => {
    render(<GoalPage />);

    expect(screen.getByRole('textbox', { name: 'Destino (opcional)' })).toBeTruthy();
    expect(button('Confirmar')).toBeTruthy();
    expect(button('Fechar')).toBeNull();
    expect(comesBefore(planCard('Plano da viagem'), planCard('Gastos por mês'))).toBe(true);
  });

  it('stays open on top while values are filled in without confirming', () => {
    updateData((data) => ({ ...data, trip: withDestination(data.trip, 'Testal') }));
    render(<GoalPage />);

    expect(screen.getByRole('textbox', { name: 'Destino (opcional)' })).toBeTruthy();
    expect(comesBefore(planCard('Plano da viagem'), planCard('Gastos por mês'))).toBe(true);
  });

  it('collapses and moves to the end when it is confirmed', () => {
    render(<GoalPage />);

    fireEvent.input(screen.getByLabelText('Destino (opcional)'), { target: { value: 'Testal' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(screen.getByText('Testal · € · 6 meses')).toBeTruthy();
    expect(button('Editar')).toBeTruthy();
    expect(planIsAtEnd('Plano da viagem')).toBe(true);
    expect(appData.value.trip.confirmed).toBe(true);
  });

  it('opens collapsed at the end, with a summary, once the plan is confirmed', () => {
    confirmTrip();
    render(<GoalPage />);

    expect(screen.getByText('Bragança · € · 6 meses · reserva de 10%')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Destino (opcional)' })).toBeNull();
    expect(planIsAtEnd('Plano da viagem')).toBe(true);
  });

  it('opens on Editar and closes on Fechar, without Confirmar, after the first confirmation', () => {
    confirmTrip();
    render(<GoalPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByRole('textbox', { name: 'Destino (opcional)' })).toBeTruthy();
    expect(button('Confirmar')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('textbox', { name: 'Destino (opcional)' })).toBeNull();
    expect(planIsAtEnd('Plano da viagem')).toBe(true);
  });

  it('asks for Confirmar again once something in the plan changes', () => {
    confirmTrip();
    render(<GoalPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais um mês' }));

    expect(button('Fechar')).toBeNull();
    expect(appData.value.trip.confirmed).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(screen.getByText('Bragança · € · 7 meses · reserva de 10%')).toBeTruthy();
    expect(planIsAtEnd('Plano da viagem')).toBe(true);
    expect(appData.value.trip.confirmed).toBe(true);
  });

  it('does not collapse or move while the first values are typed', () => {
    chooseCar();
    render(<GoalPage />);

    fireEvent.input(screen.getByLabelText('Valor do carro'), { target: { value: '5000000' } });

    expect(button('Confirmar')).toBeTruthy();
    expect(comesBefore(planCard('Plano da meta'), planCard('Custos extras'))).toBe(true);
  });

  it('confirms and summarizes the plan of a car', () => {
    chooseCar();
    render(<GoalPage />);

    fireEvent.input(screen.getByLabelText('Valor do carro'), { target: { value: '5000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(screen.getByText(/50\.000,00 · à vista/)).toBeTruthy();
    expect(planIsAtEnd('Plano da meta')).toBe(true);
    expect(appData.value.assets.car.confirmed).toBe(true);
  });
});
