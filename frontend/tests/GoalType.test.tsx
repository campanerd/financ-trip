import { emptyAppData, money, withDisplayCurrency } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GoalTypePicker } from '../src/components/GoalTypePicker';
import { TabBar } from '../src/components/TabBar';
import { GoalPage } from '../src/pages/GoalPage';
import { MonthPage } from '../src/pages/MonthPage';
import {
  appData,
  goalOverview,
  goalType,
  rateState,
  saveTransaction,
  today,
  tripOverview,
  updateData,
} from '../src/state/store';

// A troca do tipo fica em Ajustes; aqui ela vem junto da tela da meta para testar as duas juntas
function GoalScreens() {
  const type = goalType.value;
  return (
    <>
      {type !== 'unchosen' && <GoalTypePicker current={type} />}
      <GoalPage />
    </>
  );
}

const fill = (label: string, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
const choose = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
// Toda troca de tipo pede confirmação
const switchTo = (type: string) => {
  choose(type);
  choose('Trocar');
};

describe('goal type', () => {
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

  it('starts as a trip and offers the four types', () => {
    render(<GoalScreens />);

    const picker = within(screen.getByRole('group', { name: 'Tipo de meta' }));
    expect(picker.getByRole('button', { name: 'Viagem' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(picker.getByRole('button', { name: 'Carro' })).toBeTruthy();
    expect(picker.getByRole('button', { name: 'Imóvel' })).toBeTruthy();
    expect(picker.getByRole('button', { name: 'Outra' })).toBeTruthy();
  });

  it('asks before switching even while nothing was filled in', () => {
    render(<GoalScreens />);

    choose('Carro');

    expect(goalType.value).toBe('trip');
    expect(screen.getByRole('alert').textContent).toContain('Trocar para Carro');

    choose('Trocar');

    expect(goalType.value).toBe('car');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText('Valor do carro')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar pro carro' })).toBeTruthy();
    expect(screen.getByLabelText('Meta do carro')).toBeTruthy();
  });

  it('follows the type in the texts of each goal', () => {
    render(<GoalScreens />);

    switchTo('Imóvel');
    expect(screen.getByLabelText('Valor do imóvel')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar pro imóvel' })).toBeTruthy();

    switchTo('Outra');
    expect(screen.getByLabelText('Valor da meta')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Guardar pra meta' })).toBeTruthy();
  });

  it('asks before leaving a trip plan that has data, and keeps that plan', () => {
    render(<GoalScreens />);
    fireEvent.click(within(screen.getByLabelText('Gastos únicos')).getByText('Gasto'));
    fill('Nome', 'Seguro');
    fill('Valor', '100000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    choose('Carro');

    expect(goalType.value).toBe('trip');
    expect(screen.getByRole('alert').textContent).toContain('Trocar para Carro');
    expect(screen.getByRole('alert').textContent).toContain('plano da viagem fica guardado');

    choose('Trocar');

    expect(goalType.value).toBe('car');
    // O plano da viagem continua guardado
    expect(appData.value.trip.oneOffCosts).toHaveLength(1);

    switchTo('Viagem');

    expect(goalType.value).toBe('trip');
    expect(tripOverview.value.goal.total.EUR).toBe(100000);
  });

  it('stays on the current type when the change is cancelled', () => {
    render(<GoalScreens />);
    fireEvent.click(within(screen.getByLabelText('Gastos únicos')).getByText('Gasto'));
    fill('Nome', 'Seguro');
    fill('Valor', '100000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    choose('Carro');
    choose('Cancelar');

    expect(goalType.value).toBe('trip');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps a plan of its own for each asset type', () => {
    render(<GoalScreens />);
    switchTo('Carro');
    fill('Valor do carro', '5000000');

    choose('Imóvel');
    expect(screen.getByRole('alert').textContent).toContain('plano do carro fica guardado');
    choose('Trocar');

    const propertyValue = () => screen.getByLabelText('Valor do imóvel') as HTMLInputElement;
    expect(propertyValue().value).toBe('');
    fill('Valor do imóvel', '30000000');

    switchTo('Carro');

    expect((screen.getByLabelText('Valor do carro') as HTMLInputElement).value).toBe('50.000,00');
    expect(appData.value.assets.car.value).toEqual(money(5_000_000, 'EUR'));
    expect(appData.value.assets.property.value).toEqual(money(30_000_000, 'EUR'));
    expect(appData.value.assets.other.value).toBeUndefined();
  });

  it('builds a car goal from the value, paid in full', () => {
    render(<GoalScreens />);
    switchTo('Carro');

    fill('Valor do carro', '8000000');

    expect(appData.value.assets.car.value).toEqual(money(8_000_000, 'EUR'));
    expect(goalOverview.value.total).toEqual({ EUR: 8_000_000 });
  });

  it('asks only for the down payment when paying with an entry', () => {
    render(<GoalScreens />);
    switchTo('Carro');
    fill('Valor do carro', '8000000');

    choose('Com entrada');
    fill('Percentual da entrada', '20');

    expect(appData.value.assets.car.payment).toEqual({ kind: 'down', percent: 20 });
    expect(goalOverview.value.total).toEqual({ EUR: 1_600_000 });
    expect(screen.getByText(/Entrada de/).textContent).toContain('16.000,00');
  });

  it('goes back to paying in full', () => {
    render(<GoalScreens />);
    switchTo('Carro');
    fill('Valor do carro', '8000000');
    choose('Com entrada');
    fill('Percentual da entrada', '20');

    choose('À vista');

    expect(appData.value.assets.car.payment).toEqual({ kind: 'full' });
    expect(goalOverview.value.total.EUR).toBe(8_000_000);
  });

  it('shows an error for an entry out of range and keeps the last valid one', () => {
    render(<GoalScreens />);
    switchTo('Carro');
    fill('Valor do carro', '8000000');
    choose('Com entrada');
    fill('Percentual da entrada', '20');

    fill('Percentual da entrada', '150');

    expect(screen.getByRole('alert').textContent).toContain('entre 0% e 100%');
    expect(appData.value.assets.car.payment).toEqual({ kind: 'down', percent: 20 });
  });

  it('clears the value of the asset when the field is emptied', () => {
    render(<GoalScreens />);
    switchTo('Carro');
    fill('Valor do carro', '8000000');

    fill('Valor do carro', '');

    expect(appData.value.assets.car.value).toBeUndefined();
    expect(goalOverview.value.total).toEqual({});
  });

  it('fills the ring with what was saved toward the asset', () => {
    render(<GoalScreens />);
    switchTo('Carro');
    fill('Valor do carro', '8000000');
    saveTransaction({
      id: 's1',
      kind: 'saving',
      amount: money(2_000_000, 'EUR'),
      date: today(),
    });

    expect(goalOverview.value.status?.progress).toBe(0.25);
  });
});

describe('asset extras and reserve', () => {
  beforeEach(() => {
    updateData(() => ({
      ...emptyAppData(),
      goal: { type: 'trip' },
      settings: withDisplayCurrency(emptyAppData().settings, 'EUR'),
    }));
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  const startCar = () => {
    render(<GoalScreens />);
    switchTo('Carro');
    fill('Valor do carro', '8000000');
  };

  it('adds extra costs to the goal and keeps them out of the trip plan', () => {
    startCar();

    fireEvent.click(within(screen.getByLabelText('Custos extras')).getByText('Custo'));
    fill('Nome', 'Documentação');
    fill('Valor', '250000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(appData.value.assets.car.extraCosts).toHaveLength(1);
    expect(appData.value.trip.oneOffCosts).toHaveLength(0);
    expect(goalOverview.value.total).toEqual({ EUR: 8_250_000 });
    expect(within(screen.getByLabelText('Custos extras')).getByText('Documentação')).toBeTruthy();
  });

  it('edits and removes an extra cost', () => {
    startCar();
    fireEvent.click(within(screen.getByLabelText('Custos extras')).getByText('Custo'));
    fill('Nome', 'Seguro');
    fill('Valor', '100000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    fireEvent.click(screen.getByText('Seguro'));
    fill('Valor', '150000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(goalOverview.value.total.EUR).toBe(8_150_000);

    fireEvent.click(screen.getByText('Seguro'));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir custo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Toque de novo para excluir' }));

    expect(appData.value.assets.car.extraCosts).toHaveLength(0);
    expect(goalOverview.value.total.EUR).toBe(8_000_000);
  });

  it('adds a percentage reserve on top of the down payment and the extras', () => {
    startCar();
    choose('Com entrada');
    fill('Percentual da entrada', '20');
    fireEvent.click(within(screen.getByLabelText('Custos extras')).getByText('Custo'));
    fill('Nome', 'Taxas');
    fill('Valor', '400000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    choose('%');
    fill('Percentual da reserva', '10');

    // entrada 16.000 + extras 4.000 = 20.000; reserva de 10% = 2.000
    expect(appData.value.assets.car.reserve).toEqual({ kind: 'percent', percent: 10 });
    expect(goalOverview.value.total).toEqual({ EUR: 2_200_000 });
    expect(screen.getByText(/a mais sobre a entrada e os custos extras/)).toBeTruthy();
  });

  it('adds a fixed reserve', () => {
    startCar();

    choose('Valor');
    fill('Valor da reserva', '500000');

    expect(goalOverview.value.total).toEqual({ EUR: 8_500_000 });
  });

  it('keeps the reserve of each plan apart', () => {
    startCar();
    choose('%');
    fill('Percentual da reserva', '10');

    expect(appData.value.trip.reserve).toEqual({ kind: 'none' });
  });

  it('follows the goal in the texts outside the goal screen', () => {
    updateData((data) => ({ ...data, goal: { type: 'property' } }));
    render(<MonthPage />);

    expect(screen.getByText(/o que guardou para o imóvel/)).toBeTruthy();
    expect(screen.queryByText(/para a viagem/)).toBeNull();
  });
});

describe('first choice of the goal type', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('shows only the choice of the type until one is chosen', () => {
    render(<GoalPage />);

    expect(screen.getByRole('heading', { name: 'Qual é a sua meta?' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Tipo de meta' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Plano da viagem' })).toBeNull();
  });

  it('chooses the type right away, without asking, and opens its plan', () => {
    render(<GoalPage />);

    choose('Carro');

    expect(goalType.value).toBe('car');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText('Valor do carro')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Qual é a sua meta?' })).toBeNull();
  });

  it('has no goal to reach before the type is chosen', () => {
    expect(goalOverview.value.total).toEqual({});
    expect(goalOverview.value.status?.goal.cents ?? 0).toBe(0);
  });
});

describe('tab bar', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
  });

  afterEach(cleanup);

  it('names the goal tab after the chosen type', () => {
    render(<TabBar active="summary" />);
    expect(screen.getByText('Meta')).toBeTruthy();

    updateData((data) => ({ ...data, goal: { type: 'trip' } }));
    cleanup();
    render(<TabBar active="summary" />);
    expect(screen.getByText('Viagem')).toBeTruthy();

    updateData((data) => ({ ...data, goal: { type: 'car' } }));
    cleanup();
    render(<TabBar active="summary" />);

    expect(screen.getByText('Carro')).toBeTruthy();
    expect(screen.queryByText('Viagem')).toBeNull();
  });
});
