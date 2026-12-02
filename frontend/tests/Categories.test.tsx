import { emptyAppData, money } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RecurringSheet } from '../src/components/RecurringSheet';
import { MonthPage } from '../src/pages/MonthPage';
import {
  appData,
  rateState,
  saveTransaction,
  selectedMonth,
  today,
  updateData,
} from '../src/state/store';

const fill = (label: string, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const categories = () => within(screen.getByRole('group', { name: 'Categoria' }));

describe('categories', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
    rateState.value = { loading: false };
    selectedMonth.value = today().slice(0, 7);
  });

  afterEach(cleanup);

  it('offers the expense categories and saves the chosen one', () => {
    render(<MonthPage />);
    click('Novo lançamento');

    expect(
      categories()
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Moradia', 'Comida', 'Transporte', 'Lazer', 'Saúde', 'Contas', 'Outros']);

    fill('Valor', '4500');
    fireEvent.click(categories().getByRole('button', { name: 'Comida' }));
    click('Salvar');

    expect(appData.value.transactions[0]).toMatchObject({
      category: 'food',
      description: 'Comida',
    });
  });

  it('switches to the income categories and drops one that does not fit', () => {
    render(<MonthPage />);
    click('Novo lançamento');
    fireEvent.click(categories().getByRole('button', { name: 'Comida' }));

    click('Entrada');

    expect(categories().getByRole('button', { name: 'Salário' })).toBeTruthy();
    expect(categories().queryByRole('button', { pressed: true })).toBeNull();

    fill('Valor', '100000');
    click('Salvar');

    expect(appData.value.transactions[0].category).toBeUndefined();
  });

  it('has no categories for saving', () => {
    render(<MonthPage />);
    click('Novo lançamento');

    click('Guardar');

    expect(screen.queryByRole('group', { name: 'Categoria' })).toBeNull();
  });

  it('unselects a category on a second tap', () => {
    render(<MonthPage />);
    click('Novo lançamento');
    fill('Valor', '4500');

    fireEvent.click(categories().getByRole('button', { name: 'Lazer' }));
    fireEvent.click(categories().getByRole('button', { name: 'Lazer' }));
    click('Salvar');

    expect(appData.value.transactions[0].category).toBeUndefined();
  });

  it('keeps the free description and shows the category below it', () => {
    render(<MonthPage />);
    click('Novo lançamento');
    fill('Valor', '4500');
    fill('Descrição (opcional)', 'Mercado');
    fireEvent.click(categories().getByRole('button', { name: 'Comida' }));
    click('Salvar');

    expect(screen.getByText('Mercado')).toBeTruthy();
    expect(screen.getByText('Saída · Comida')).toBeTruthy();
  });

  it('changes the category of a transaction that had none', () => {
    saveTransaction({ id: 'old', kind: 'expense', amount: money(1000, 'BRL'), date: today() });
    render(<MonthPage />);

    fireEvent.click(screen.getByText('Saída', { selector: '.row-title' }));
    fireEvent.click(categories().getByRole('button', { name: 'Transporte' }));
    click('Salvar');

    expect(appData.value.transactions[0]).toMatchObject({ id: 'old', category: 'transport' });
  });

  it('renames a transaction named after its category when the category changes', () => {
    saveTransaction({
      id: 't1',
      kind: 'expense',
      amount: money(1000, 'BRL'),
      date: today(),
      category: 'food',
    });
    render(<MonthPage />);

    fireEvent.click(screen.getByText('Comida', { selector: '.row-title' }));
    expect((screen.getByLabelText('Descrição (opcional)') as HTMLInputElement).value).toBe('');
    fireEvent.click(categories().getByRole('button', { name: 'Lazer' }));
    click('Salvar');

    expect(appData.value.transactions[0]).toMatchObject({
      category: 'leisure',
      description: 'Lazer',
    });
  });

  it('adds up the month by category, biggest first, uncategorized last', () => {
    const date = today();
    saveTransaction({ id: 'a', kind: 'expense', amount: money(1000, 'BRL'), date });
    saveTransaction({
      id: 'b',
      kind: 'expense',
      amount: money(2000, 'BRL'),
      date,
      category: 'food',
    });
    saveTransaction({
      id: 'c',
      kind: 'expense',
      amount: money(5000, 'BRL'),
      date,
      category: 'housing',
    });
    saveTransaction({
      id: 'd',
      kind: 'income',
      amount: money(90000, 'BRL'),
      date,
      category: 'salary',
    });
    render(<MonthPage />);

    const card = within(screen.getByLabelText('Por categoria'));
    const expenses = within(card.getByLabelText('Saídas'));
    expect(
      expenses.getAllByRole('listitem').map((row) => row.textContent?.replace(/\s/g, ' ')),
    ).toEqual(['MoradiaR$ 50,00', 'ComidaR$ 20,00', 'Sem categoriaR$ 10,00']);
    expect(within(card.getByLabelText('Entradas')).getByText('Salário')).toBeTruthy();
  });

  it('carries the category of a recurring item', () => {
    render(<RecurringSheet defaultMonth={today().slice(0, 7)} onClose={() => {}} />);
    fill('Valor', '150000');
    fireEvent.click(categories().getByRole('button', { name: 'Moradia' }));
    click('Salvar');

    expect(appData.value.recurringItems[0]).toMatchObject({
      category: 'housing',
      description: 'Moradia',
    });
  });
});
