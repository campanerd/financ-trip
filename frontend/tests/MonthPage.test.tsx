import { emptyAppData } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MonthPage } from '../src/pages/MonthPage';
import { appData, rateState, selectedMonth, today, updateData } from '../src/state/store';

const fill = (label: string, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } });

describe('MonthPage', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
    rateState.value = { loading: false };
    selectedMonth.value = today().slice(0, 7);
  });

  afterEach(cleanup);

  it('shows an empty state when the month has no transactions', () => {
    render(<MonthPage />);

    expect(screen.getByText('Nenhum lançamento neste mês')).toBeTruthy();
  });

  it('adds an expense from the sheet and shows it in the list', async () => {
    render(<MonthPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Novo lançamento' }));
    fill('Valor', '5000');
    fill('Descrição (opcional)', 'Mercado');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('Mercado')).toBeTruthy();
    expect(appData.value.transactions).toHaveLength(1);
    expect(appData.value.transactions[0].amount).toEqual({ cents: 5000, currency: 'BRL' });
  });

  it('shows the error and keeps the sheet open when there is no amount', async () => {
    render(<MonthPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Novo lançamento' }));
    // Letras não entram no campo, então ele continua vazio
    fill('Valor', 'abc');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect((screen.getByLabelText('Valor') as HTMLInputElement).value).toBe('');
    expect((await screen.findByRole('alert')).textContent).toContain('Digite um valor');
    expect(appData.value.transactions).toHaveLength(0);
  });

  it('deletes a transaction after a second tap', async () => {
    render(<MonthPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Novo lançamento' }));
    fill('Valor', '1000');
    fill('Descrição (opcional)', 'Café');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    fireEvent.click(await screen.findByText('Café'));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir lançamento' }));
    fireEvent.click(screen.getByRole('button', { name: 'Toque de novo para excluir' }));

    expect(appData.value.transactions).toHaveLength(0);
  });

  it('moves between months', () => {
    render(<MonthPage />);
    const before = selectedMonth.value;

    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));

    expect(selectedMonth.value).not.toBe(before);
  });
});
