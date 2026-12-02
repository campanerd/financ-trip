import { addMonths, emptyAppData, money } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DuesCard } from '../src/components/DuesCard';
import { PendingCard } from '../src/components/PendingCard';
import { appData, rateState, saveRecurringItem, today, updateData } from '../src/state/store';

const thisMonth = () => today().slice(0, 7);

// Conta fixa que começou no mês passado: a ocorrência do mês passado já venceu
const addOverdueBill = () =>
  saveRecurringItem({
    id: 'internet',
    kind: 'expense',
    amount: money(9990, 'BRL'),
    description: 'Internet',
    dayOfMonth: 1,
    startMonth: addMonths(thisMonth(), -1),
    endMonth: addMonths(thisMonth(), -1),
  });

describe('due confirmations', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('hides the pending card when nothing is due', () => {
    const { container } = render(<PendingCard />);

    expect(container.textContent).toBe('');
  });

  it('confirms a due bill with one tap and turns it into a transaction', () => {
    addOverdueBill();
    render(<PendingCard />);

    fireEvent.click(screen.getByRole('button', { name: 'Sim, paguei' }));

    expect(appData.value.transactions).toHaveLength(1);
    expect(appData.value.transactions[0]).toMatchObject({
      kind: 'expense',
      description: 'Internet',
      date: today(),
    });
    expect(screen.queryByText('Precisa de confirmação')).toBeNull();
  });

  it('confirms with a corrected amount from the options sheet', () => {
    addOverdueBill();
    render(<PendingCard />);

    fireEvent.click(screen.getByRole('button', { name: 'Outras opções' }));
    fireEvent.input(screen.getByLabelText('Valor pago'), { target: { value: '12000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pagamento' }));

    expect(appData.value.transactions[0].amount).toEqual(money(12000, 'BRL'));
  });

  it('skips the month after a second tap', () => {
    addOverdueBill();
    render(<PendingCard />);

    fireEvent.click(screen.getByRole('button', { name: 'Outras opções' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pular este mês' }));
    fireEvent.click(screen.getByRole('button', { name: 'Toque de novo para confirmar' }));

    expect(appData.value.transactions).toHaveLength(0);
    expect(screen.queryByText('Precisa de confirmação')).toBeNull();
  });

  it('creates a planned entry from the month card without touching the balance', async () => {
    render(<DuesCard month={thisMonth()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Previsão' }));
    fireEvent.input(screen.getByLabelText('Valor'), { target: { value: '20000' } });
    fireEvent.input(screen.getByLabelText('Descrição (opcional)'), { target: { value: 'Freela' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar previsão' }));

    expect(await screen.findByText('Freela')).toBeTruthy();
    expect(appData.value.plannedEntries).toHaveLength(1);
    expect(appData.value.transactions).toHaveLength(0);
  });
});
