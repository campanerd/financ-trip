import { addMonths, emptyAppData, money, withDisplayCurrency } from '@financ-trip/backend';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MonthPage } from '../src/pages/MonthPage';
import { SummaryPage } from '../src/pages/SummaryPage';
import {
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
