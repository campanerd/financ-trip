import { addMonths, emptyAppData, money, withDisplayCurrency } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MonthPage } from '../src/pages/MonthPage';
import { SummaryPage } from '../src/pages/SummaryPage';
import {
  appData,
  ledger,
  ledgerWithFuture,
  rateState,
  saveInstallmentPurchase,
  saveTransaction,
  selectedMonth,
  today,
  updateData,
} from '../src/state/store';

const thisMonth = () => today().slice(0, 7);
const text = (value: string | null | undefined) => (value ?? '').replace(/ /g, ' ');

// Geladeira de 1.200 € em 6x, a primeira no mês passado: 2 parcelas já entraram (mês passado e este)
function buyFridge() {
  saveInstallmentPurchase({
    id: 'fridge',
    amount: money(120000, 'EUR'),
    count: 6,
    firstDate: `${addMonths(thisMonth(), -1)}-05`,
    description: 'Geladeira',
    category: 'housing',
  });
}

describe('installments in the ledger', () => {
  beforeEach(() => {
    updateData(() => {
      const data = emptyAppData();
      return { ...data, settings: withDisplayCurrency(data.settings, 'EUR') };
    });
    rateState.value = { loading: false };
    selectedMonth.value = thisMonth();
  });

  afterEach(cleanup);

  it('counts only the installments up to this month in the balance', () => {
    buyFridge();

    expect(ledger.value.map((item) => item.id)).toEqual([
      'installment:fridge:1',
      'installment:fridge:2',
    ]);
    expect(ledgerWithFuture.value).toHaveLength(6);
  });

  it('takes the installments that already came in out of the available balance', () => {
    saveTransaction({ id: 'pay', kind: 'income', amount: money(100000, 'EUR'), date: today() });
    buyFridge();
    render(<SummaryPage />);

    // 1.000 - 200 - 200: as 4 parcelas dos próximos meses ainda não contam
    expect(screen.getByLabelText('€ 600,00')).toBeTruthy();
  });

  it('shows the installment of the month in the month list, with its number', () => {
    buyFridge();
    render(<MonthPage />);

    const row = screen.getByText('Geladeira (2/6)').closest('button')!;
    expect(text(row.textContent)).toContain('Parcela · Moradia');
    expect(text(row.textContent)).toContain('€ 200,00');
    expect(text(document.querySelector('.stats')?.textContent)).toContain('€ 200,00');
  });

  it('already shows the installments of a month that has not come yet', () => {
    buyFridge();
    selectedMonth.value = addMonths(thisMonth(), 4);
    render(<MonthPage />);

    expect(screen.getByText('Geladeira (6/6)')).toBeTruthy();
  });

  it('has nothing after the last installment', () => {
    buyFridge();
    selectedMonth.value = addMonths(thisMonth(), 5);
    render(<MonthPage />);

    expect(screen.getByText('Nenhum lançamento neste mês')).toBeTruthy();
  });

  it('adds the installment to the category of the month', () => {
    buyFridge();
    render(<MonthPage />);

    expect(text(document.body.textContent)).toContain('Moradia');
    const card = screen.getByRole('region', { name: /categoria/i });
    expect(text(card.textContent)).toContain('€ 200,00');
  });
});

describe('launching a purchase in installments', () => {
  beforeEach(() => {
    updateData(() => {
      const data = emptyAppData();
      return { ...data, settings: withDisplayCurrency(data.settings, 'EUR') };
    });
    rateState.value = { loading: false };
    selectedMonth.value = thisMonth();
    render(<MonthPage />);
  });

  afterEach(cleanup);

  const fill = (label: string, value: string) =>
    fireEvent.input(screen.getByLabelText(label), { target: { value } });
  const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const hint = () =>
    text(document.querySelector('#tx-installments')?.closest('.field')?.textContent);

  it('saves the purchase once and shows its first installment in the month', () => {
    tap('Novo lançamento');
    tap('Parcelado');
    fill('Valor total', '120000');
    fill('Número de parcelas', '6');
    fill('Descrição (opcional)', 'Geladeira');

    expect(hint()).toContain('6x de € 200,00');
    expect(hint()).toContain(`última em`);
    tap('Salvar');

    expect(appData.value.transactions).toEqual([]);
    expect(appData.value.installmentPurchases).toMatchObject([
      {
        amount: { cents: 120000, currency: 'EUR' },
        count: 6,
        firstDate: today(),
        description: 'Geladeira',
      },
    ]);
    expect(screen.getByText('Geladeira (1/6)')).toBeTruthy();
  });

  it('says the installments are about a value when the division is not exact', () => {
    tap('Novo lançamento');
    tap('Parcelado');
    fill('Valor total', '1000');
    fill('Número de parcelas', '3');

    expect(hint()).toContain('3x de cerca de € 3,33');
  });

  it('refuses a number of installments out of range, and saves nothing', () => {
    tap('Novo lançamento');
    tap('Parcelado');
    fill('Valor total', '120000');
    fill('Número de parcelas', '1');
    tap('Salvar');

    expect(screen.getByRole('alert').textContent).toContain('entre 2 e 48');
    expect(appData.value.installmentPurchases).toEqual([]);
  });

  it('offers installments only for a new expense', () => {
    tap('Novo lançamento');
    expect(screen.getByRole('button', { name: 'Parcelado' })).toBeTruthy();

    tap('Entrada');
    expect(screen.queryByRole('button', { name: 'Parcelado' })).toBeNull();
  });

  it('opens the whole purchase from one installment and saves the changes', () => {
    cleanup();
    buyFridge();
    render(<MonthPage />);

    fireEvent.click(screen.getByText('Geladeira (2/6)'));
    expect(screen.getByText('Editar compra parcelada')).toBeTruthy();
    expect((screen.getByLabelText('Número de parcelas') as HTMLInputElement).value).toBe('6');

    fill('Número de parcelas', '10');
    tap('Salvar');

    expect(appData.value.installmentPurchases).toMatchObject([{ id: 'fridge', count: 10 }]);
    expect(screen.getByText('Geladeira (2/10)')).toBeTruthy();
  });

  it('deletes the purchase with all its installments', () => {
    cleanup();
    buyFridge();
    render(<MonthPage />);

    fireEvent.click(screen.getByText('Geladeira (2/6)'));
    tap('Excluir a compra e todas as parcelas');
    tap('Toque de novo para excluir');

    expect(appData.value.installmentPurchases).toEqual([]);
    expect(screen.queryByText('Geladeira (2/6)')).toBeNull();
  });

  it('turns the purchase into a single expense when it is changed to paid at once', () => {
    cleanup();
    buyFridge();
    render(<MonthPage />);

    fireEvent.click(screen.getByText('Geladeira (2/6)'));
    tap('À vista');
    tap('Salvar');

    expect(appData.value.installmentPurchases).toEqual([]);
    expect(appData.value.transactions).toMatchObject([
      { kind: 'expense', amount: { cents: 120000, currency: 'EUR' }, description: 'Geladeira' },
    ]);
  });
});
