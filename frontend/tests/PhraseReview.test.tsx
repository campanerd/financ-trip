import { addDays, emptyAppData, phraseDate, readPhrase } from '@financ-trip/backend';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PhraseReview } from '../src/components/PhraseReview';
import { appData, today, updateData } from '../src/state/store';

const show = (phrase: string) => render(<PhraseReview items={readPhrase(phrase)} />);
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('reviewing and launching what the code read', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
  });

  afterEach(() => {
    act(() => cleanup());
  });

  it('saves nothing until the person taps to launch', () => {
    show('gastei R$45 no mercado');

    expect(appData.value.transactions).toHaveLength(0);
    expect(appData.value.plannedEntries).toHaveLength(0);
  });

  it('launches an expense of today with its amount, category and own words', () => {
    show('gastei R$45 no mercado');

    tap('Lançar');

    expect(appData.value.transactions).toMatchObject([
      {
        kind: 'expense',
        amount: { cents: 4500, currency: 'BRL' },
        date: today(),
        category: 'food',
        description: 'gastei R$45 no mercado',
      },
    ]);
    expect(screen.getByText('Lançado ✓')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Lançar' })).toBeNull();
  });

  it('puts a past day on its date', () => {
    show('ontem ganhei cem reais de um freela');

    tap('Lançar');

    expect(appData.value.transactions).toMatchObject([
      { kind: 'income', date: addDays(today(), -1), category: 'freelance' },
    ]);
  });

  it('turns a future item into a planned entry, not into a transaction', () => {
    const [item] = readPhrase('sexta que vem vou pagar 300 de aluguel');
    show('sexta que vem vou pagar 300 de aluguel');

    tap('Criar previsão');

    expect(appData.value.transactions).toHaveLength(0);
    expect(appData.value.plannedEntries).toMatchObject([
      {
        kind: 'expense',
        amount: { cents: 30000 },
        dueDate: phraseDate(item!, today()),
        category: 'housing',
      },
    ]);
    expect(screen.getByText('Previsão criada ✓')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  });

  it('refuses to forecast a saving, and says why', () => {
    show('semana que vem vou guardar 200 na caixinha');

    tap('Criar previsão');

    expect(screen.getByRole('alert').textContent).toContain('Guardar no futuro');
    expect(appData.value.plannedEntries).toHaveLength(0);
    expect(appData.value.transactions).toHaveLength(0);
  });

  it('asks for the kind when the code could not tell, and waits for the answer', () => {
    show('50 reais');
    const launch = screen.getByRole('button', { name: 'Lançar' }) as HTMLButtonElement;
    expect(launch.disabled).toBe(true);

    fireEvent.click(within(screen.getByRole('group')).getByRole('button', { name: 'Saída' }));
    expect(launch.disabled).toBe(false);
    fireEvent.click(launch);

    expect(appData.value.transactions).toMatchObject([
      { kind: 'expense', amount: { cents: 5000 } },
    ]);
  });

  it('lets the person choose to save the money instead', () => {
    show('50 reais');

    fireEvent.click(within(screen.getByRole('group')).getByRole('button', { name: 'Guardar' }));
    tap('Lançar');

    expect(appData.value.transactions).toMatchObject([{ kind: 'saving', amount: { cents: 5000 } }]);
    expect(appData.value.transactions[0]!.category).toBeUndefined();
  });

  it('launches every item of a long message at once', () => {
    show(
      'hoje eu gastei 35 no mercado, ontem ganhei cem reais de um freelance e na quarta da semana que vem vou ter que gastar cento cinquenta na taxa do meu cartao',
    );

    tap('Lançar todos (3)');

    expect(appData.value.transactions.map((entry) => entry.amount.cents).sort()).toEqual([
      10000, 3500,
    ]);
    expect(appData.value.plannedEntries).toMatchObject([{ amount: { cents: 15000 } }]);
    expect(screen.queryByRole('button', { name: /Lançar todos/ })).toBeNull();
  });

  it('undoes a launched transaction, and lets it be launched again', () => {
    show('gastei R$45 no mercado');
    tap('Lançar');

    tap('Desfazer');

    expect(appData.value.transactions).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Lançar' })).toBeTruthy();
  });

  it('undoes a planned entry', () => {
    show('sexta que vem vou pagar 300 de aluguel');
    tap('Criar previsão');

    tap('Desfazer');

    expect(appData.value.plannedEntries).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Criar previsão' })).toBeTruthy();
  });

  it('edits a launched transaction in the same sheet used everywhere else', () => {
    show('gastei R$45 no mercado');
    tap('Lançar');

    tap('Editar');
    fireEvent.input(screen.getByLabelText(/Valor/), { target: { value: '5000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(appData.value.transactions).toHaveLength(1);
    expect(appData.value.transactions[0]!.amount.cents).toBe(5000);
    expect(screen.getByText('Lançado ✓')).toBeTruthy();
  });

  it('notices when the transaction was deleted while editing', () => {
    show('gastei R$45 no mercado');
    tap('Lançar');

    tap('Editar');
    tap('Excluir lançamento');
    tap('Toque de novo para excluir');

    expect(appData.value.transactions).toHaveLength(0);
    expect(screen.getByText('Lançamento excluído.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull();
  });
});
