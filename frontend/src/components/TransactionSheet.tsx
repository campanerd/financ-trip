import {
  amountToInput,
  type Category,
  type Currency,
  type IsoDate,
  money,
  parseAmount,
  type Transaction,
  type TransactionKind,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { goalLabels } from '../goalLabels';
import { messageOf, newId } from '../id';
import { deleteTransaction, displayCurrency, goalType, saveTransaction } from '../state/store';
import { BottomSheet } from './BottomSheet';
import { CategoryField, categoryFor, typedDescription } from './CategoryField';
import { type Choice, ChoiceRow } from './ChoiceRow';
import { MoneyField } from './MoneyField';

type Props = {
  // Sem lançamento: cria um novo
  transaction?: Transaction;
  defaultDate: IsoDate;
  defaultKind?: TransactionKind;
  onClose: () => void;
};

const kinds: Choice<TransactionKind>[] = [
  { value: 'income', label: 'Entrada', tone: 'income' },
  { value: 'expense', label: 'Saída', tone: 'expense' },
  { value: 'saving', label: 'Guardar', tone: 'saving' },
];

const placeholders: Record<TransactionKind, string> = {
  income: 'Ex.: freela, salário',
  expense: 'Ex.: mercado, aluguel',
  saving: 'Ex.: guardado de dezembro',
};

export function TransactionSheet({ transaction, defaultDate, defaultKind, onClose }: Props) {
  const [kind, setKind] = useState<TransactionKind>(transaction?.kind ?? defaultKind ?? 'expense');
  const [amount, setAmount] = useState(transaction ? amountToInput(transaction.amount.cents) : '');
  const [currency, setCurrency] = useState<Currency>(
    transaction?.amount.currency ?? displayCurrency.value,
  );
  const [category, setCategory] = useState<Category | undefined>(transaction?.category);
  const [description, setDescription] = useState(
    transaction ? typedDescription(transaction.description, transaction.category) : '',
  );
  const [date, setDate] = useState<IsoDate>(transaction?.date ?? defaultDate);
  const [external, setExternal] = useState(transaction?.external ?? false);
  const [error, setError] = useState<string>();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const submit = (event: Event) => {
    event.preventDefault();
    try {
      saveTransaction({
        id: transaction?.id ?? newId(),
        kind,
        amount: money(parseAmount(amount), currency),
        date,
        description,
        category: categoryFor(kind, category),
        external,
        sourceKey: transaction?.sourceKey,
      });
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const remove = () => {
    if (!transaction) {
      return;
    }
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    deleteTransaction(transaction.id);
    onClose();
  };

  return (
    <BottomSheet title={transaction ? 'Editar lançamento' : 'Novo lançamento'} onClose={onClose}>
      <form class="form" onSubmit={submit} noValidate>
        <ChoiceRow label="Tipo de lançamento" options={kinds} value={kind} onChange={setKind} />

        <MoneyField
          id="tx-amount"
          amount={amount}
          currency={currency}
          onAmount={setAmount}
          onCurrency={setCurrency}
        />

        <CategoryField kind={kind} value={category} onChange={setCategory} />

        <div class="field">
          <label class="field-label" for="tx-description">
            Descrição (opcional)
          </label>
          <input
            id="tx-description"
            class="input"
            maxLength={80}
            placeholder={placeholders[kind]}
            value={description}
            onInput={(event) => setDescription(event.currentTarget.value)}
          />
        </div>

        <div class="field">
          <label class="field-label" for="tx-date">
            Data
          </label>
          <input
            id="tx-date"
            class="input"
            type="date"
            value={date}
            onInput={(event) => setDate(event.currentTarget.value)}
          />
        </div>

        {kind === 'saving' && (
          <label class="check">
            <input
              type="checkbox"
              checked={external}
              onChange={(event) => setExternal(event.currentTarget.checked)}
            />
            <span>
              Dinheiro que eu já tinha guardado
              <small>
                Não sai do saldo do mês, só entra na {goalLabels[goalType.value].fund.toLowerCase()}
                .
              </small>
            </span>
          </label>
        )}

        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" class="button button-primary">
          Salvar
        </button>
        {transaction && (
          <button type="button" class="button button-danger" onClick={remove}>
            {confirmingDelete ? 'Toque de novo para excluir' : 'Excluir lançamento'}
          </button>
        )}
      </form>
    </BottomSheet>
  );
}
