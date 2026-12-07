import {
  addMonths,
  amountToInput,
  type Category,
  type Currency,
  format,
  installmentAmounts,
  type InstallmentPurchase,
  type IsoDate,
  MAX_INSTALLMENTS,
  MIN_INSTALLMENTS,
  money,
  parseAmount,
  type Transaction,
  type TransactionKind,
  yearMonthOf,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { formatShortMonth } from '../format';
import { goalLabels } from '../goalLabels';
import { messageOf, newId } from '../id';
import {
  deleteInstallmentPurchase,
  deleteTransaction,
  displayCurrency,
  goalType,
  saveInstallmentPurchase,
  saveTransaction,
} from '../state/store';
import { BottomSheet } from './BottomSheet';
import { CategoryField, categoryFor, typedDescription } from './CategoryField';
import { type Choice, ChoiceRow } from './ChoiceRow';
import { MoneyField } from './MoneyField';

type Props = {
  // Sem lançamento: cria um novo
  transaction?: Transaction;
  // Compra parcelada a editar (no lugar de um lançamento)
  purchase?: InstallmentPurchase;
  defaultDate: IsoDate;
  defaultKind?: TransactionKind;
  onClose: () => void;
};

const kinds: Choice<TransactionKind>[] = [
  { value: 'income', label: 'Entrada', tone: 'income' },
  { value: 'expense', label: 'Saída', tone: 'expense' },
  { value: 'saving', label: 'Guardar', tone: 'saving' },
];

type Payment = 'once' | 'installments';

const payments: Choice<Payment>[] = [
  { value: 'once', label: 'À vista' },
  { value: 'installments', label: 'Parcelado' },
];

const placeholders: Record<TransactionKind, string> = {
  income: 'Ex.: freela, salário',
  expense: 'Ex.: mercado, aluguel',
  saving: 'Ex.: guardado de dezembro',
};

// "6x de R$ 200,00 · última em mai/27"; undefined enquanto o valor ou as parcelas não fecham
function installmentsHint(
  amount: string,
  currency: Currency,
  count: number,
  firstDate: IsoDate,
): string | undefined {
  if (!Number.isInteger(count) || count < MIN_INSTALLMENTS || count > MAX_INSTALLMENTS) {
    return undefined;
  }
  let cents: number;
  try {
    cents = parseAmount(amount);
  } catch {
    return undefined;
  }
  if (cents < count) {
    return undefined;
  }
  const amounts = installmentAmounts(cents, count);
  const each = format(money(amounts[amounts.length - 1]!, currency));
  const value = amounts[0] === amounts[amounts.length - 1] ? each : `cerca de ${each}`;
  const last = /^\d{4}-\d{2}-\d{2}$/.test(firstDate)
    ? ` · última em ${formatShortMonth(addMonths(yearMonthOf(firstDate), count - 1))}`
    : '';
  return `${count}x de ${value}${last}`;
}

export function TransactionSheet({
  transaction,
  purchase,
  defaultDate,
  defaultKind,
  onClose,
}: Props) {
  const editing = transaction ?? purchase;
  const [kind, setKind] = useState<TransactionKind>(
    purchase ? 'expense' : (transaction?.kind ?? defaultKind ?? 'expense'),
  );
  const [amount, setAmount] = useState(editing ? amountToInput(editing.amount.cents) : '');
  const [currency, setCurrency] = useState<Currency>(
    editing?.amount.currency ?? displayCurrency.value,
  );
  const [category, setCategory] = useState<Category | undefined>(editing?.category);
  const [description, setDescription] = useState(
    editing ? typedDescription(editing.description, editing.category) : '',
  );
  const [date, setDate] = useState<IsoDate>(
    purchase?.firstDate ?? transaction?.date ?? defaultDate,
  );
  const [external, setExternal] = useState(transaction?.external ?? false);
  // Parcelar só vale para uma saída nova ou para a compra parcelada que está sendo editada
  const [payment, setPayment] = useState<Payment>(purchase ? 'installments' : 'once');
  const [count, setCount] = useState(String(purchase?.count ?? MIN_INSTALLMENTS));
  const [error, setError] = useState<string>();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canSplit = !transaction && kind === 'expense';
  const inInstallments = canSplit && payment === 'installments';

  const submit = (event: Event) => {
    event.preventDefault();
    try {
      const value = money(parseAmount(amount), currency);
      if (inInstallments) {
        saveInstallmentPurchase({
          id: purchase?.id ?? newId(),
          amount: value,
          count: Number(count),
          firstDate: date,
          description,
          category: categoryFor('expense', category),
        });
      } else {
        saveTransaction({
          id: transaction?.id ?? newId(),
          kind,
          amount: value,
          date,
          description,
          category: categoryFor(kind, category),
          external,
          sourceKey: transaction?.sourceKey,
        });
        // Uma compra parcelada que virou à vista deixa de existir como parcelada
        if (purchase) {
          deleteInstallmentPurchase(purchase.id);
        }
      }
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const remove = () => {
    if (!editing) {
      return;
    }
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    if (purchase) {
      deleteInstallmentPurchase(purchase.id);
    } else if (transaction) {
      deleteTransaction(transaction.id);
    }
    onClose();
  };

  const title = purchase
    ? 'Editar compra parcelada'
    : transaction
      ? 'Editar lançamento'
      : 'Novo lançamento';
  const hint = inInstallments ? installmentsHint(amount, currency, Number(count), date) : undefined;

  return (
    <BottomSheet title={title} onClose={onClose}>
      <form class="form" onSubmit={submit} noValidate>
        {!purchase && (
          <ChoiceRow label="Tipo de lançamento" options={kinds} value={kind} onChange={setKind} />
        )}

        {canSplit && (
          <ChoiceRow
            label="Forma de pagamento"
            options={payments}
            value={payment}
            onChange={setPayment}
          />
        )}

        <MoneyField
          id="tx-amount"
          label={inInstallments ? 'Valor total' : 'Valor'}
          amount={amount}
          currency={currency}
          onAmount={setAmount}
          onCurrency={setCurrency}
        />

        {inInstallments && (
          <div class="field">
            <label class="field-label" for="tx-installments">
              Número de parcelas
            </label>
            <div class="inline-form">
              <input
                id="tx-installments"
                class="input"
                inputMode="numeric"
                value={count}
                onInput={(event) => setCount(event.currentTarget.value.replace(/\D/g, ''))}
              />
              <span class="inline-suffix">vezes</span>
            </div>
            {hint && <p class="field-hint">{hint}</p>}
          </div>
        )}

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
            {inInstallments ? 'Data da 1ª parcela' : 'Data'}
          </label>
          <input
            id="tx-date"
            class="input"
            type="date"
            value={date}
            onInput={(event) => setDate(event.currentTarget.value)}
          />
          {inInstallments && (
            <p class="field-hint">
              As outras caem no mesmo dia dos meses seguintes e entram sozinhas, sem pedir
              confirmação.
            </p>
          )}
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
        {editing && (
          <button type="button" class="button button-danger" onClick={remove}>
            {confirmingDelete
              ? 'Toque de novo para excluir'
              : purchase
                ? 'Excluir a compra e todas as parcelas'
                : 'Excluir lançamento'}
          </button>
        )}
      </form>
    </BottomSheet>
  );
}
