import {
  amountToInput,
  type Currency,
  type IsoDate,
  money,
  parseAmount,
  type Transaction,
  type TransactionKind,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { messageOf, newId } from '../id';
import { deleteTransaction, displayCurrency, saveTransaction } from '../state/store';
import { BottomSheet } from './BottomSheet';

type Props = {
  // Sem lançamento: cria um novo
  transaction?: Transaction;
  defaultDate: IsoDate;
  defaultKind?: TransactionKind;
  onClose: () => void;
};

const kinds: { value: TransactionKind; label: string }[] = [
  { value: 'income', label: 'Entrada' },
  { value: 'expense', label: 'Saída' },
  { value: 'saving', label: 'Guardar' },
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
  const [description, setDescription] = useState(transaction?.description ?? '');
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
        <div class="choice-row" role="group" aria-label="Tipo de lançamento">
          {kinds.map((option) => (
            <button
              key={option.value}
              type="button"
              class="choice"
              data-tone={option.value}
              aria-pressed={kind === option.value}
              onClick={() => setKind(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div class="field">
          <label class="field-label" for="tx-amount">
            Valor
          </label>
          <div class="amount-row">
            <input
              id="tx-amount"
              class="input amount-input num"
              inputMode="decimal"
              autocomplete="off"
              placeholder="0,00"
              value={amount}
              onInput={(event) => setAmount(event.currentTarget.value)}
            />
            <div class="choice-row choice-row-compact" role="group" aria-label="Moeda do valor">
              {(['BRL', 'EUR'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  class="choice"
                  aria-pressed={currency === option}
                  onClick={() => setCurrency(option)}
                >
                  {option === 'BRL' ? 'R$' : '€'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="tx-description">
            Descrição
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
              <small>Não sai do saldo do mês, só entra na caixinha da viagem.</small>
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
