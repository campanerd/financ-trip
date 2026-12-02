import {
  amountToInput,
  type Category,
  type Currency,
  type DueKind,
  money,
  parseAmount,
  type RecurringItem,
  type YearMonth,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { messageOf, newId } from '../id';
import { deleteRecurringItem, displayCurrency, saveRecurringItem } from '../state/store';
import { BottomSheet } from './BottomSheet';
import { CategoryField, categoryFor, typedDescription } from './CategoryField';
import { type Choice, ChoiceRow } from './ChoiceRow';
import { MoneyField } from './MoneyField';

const kinds: Choice<DueKind>[] = [
  { value: 'expense', label: 'Conta fixa', tone: 'expense' },
  { value: 'income', label: 'Entrada fixa', tone: 'income' },
];

type Props = {
  item?: RecurringItem;
  defaultMonth: YearMonth;
  onClose: () => void;
};

// Conta ou entrada que se repete todo mês; cada mês pede confirmação no Resumo
export function RecurringSheet({ item, defaultMonth, onClose }: Props) {
  const [kind, setKind] = useState<DueKind>(item?.kind ?? 'expense');
  const [amount, setAmount] = useState(item ? amountToInput(item.amount.cents) : '');
  const [currency, setCurrency] = useState<Currency>(
    item?.amount.currency ?? displayCurrency.value,
  );
  const [category, setCategory] = useState<Category | undefined>(item?.category);
  const [description, setDescription] = useState(
    item ? typedDescription(item.description, item.category) : '',
  );
  const [day, setDay] = useState(String(item?.dayOfMonth ?? 10));
  const [startMonth, setStartMonth] = useState<YearMonth>(item?.startMonth ?? defaultMonth);
  const [endMonth, setEndMonth] = useState<string>(item?.endMonth ?? '');
  const [error, setError] = useState<string>();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const submit = (event: Event) => {
    event.preventDefault();
    try {
      saveRecurringItem({
        id: item?.id ?? newId(),
        kind,
        amount: money(parseAmount(amount), currency),
        description,
        category: categoryFor(kind, category),
        dayOfMonth: Number(day),
        startMonth,
        endMonth: endMonth || undefined,
      });
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const remove = () => {
    if (!item) {
      return;
    }
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    deleteRecurringItem(item.id);
    onClose();
  };

  return (
    <BottomSheet title={item ? 'Editar fixo' : 'Novo fixo do mês'} onClose={onClose}>
      <form class="form" onSubmit={submit} noValidate>
        <ChoiceRow label="Tipo de fixo" options={kinds} value={kind} onChange={setKind} />
        <MoneyField
          id="recurring-amount"
          amount={amount}
          currency={currency}
          onAmount={setAmount}
          onCurrency={setCurrency}
        />
        <CategoryField kind={kind} value={category} onChange={setCategory} />
        <div class="field">
          <label class="field-label" for="recurring-description">
            Descrição (opcional)
          </label>
          <input
            id="recurring-description"
            class="input"
            maxLength={80}
            placeholder={kind === 'expense' ? 'Ex.: internet, academia' : 'Ex.: salário'}
            value={description}
            onInput={(event) => setDescription(event.currentTarget.value)}
          />
        </div>
        <div class="field">
          <label class="field-label" for="recurring-day">
            Todo dia
          </label>
          <input
            id="recurring-day"
            class="input"
            type="number"
            inputMode="numeric"
            min={1}
            max={31}
            value={day}
            onInput={(event) => setDay(event.currentTarget.value)}
          />
        </div>
        <div class="field-pair">
          <div class="field">
            <label class="field-label" for="recurring-start">
              A partir de
            </label>
            <input
              id="recurring-start"
              class="input"
              type="month"
              value={startMonth}
              onInput={(event) => setStartMonth(event.currentTarget.value)}
            />
          </div>
          <div class="field">
            <label class="field-label" for="recurring-end">
              Até (opcional)
            </label>
            <input
              id="recurring-end"
              class="input"
              type="month"
              value={endMonth}
              onInput={(event) => setEndMonth(event.currentTarget.value)}
            />
          </div>
        </div>
        <p class="field-hint">
          Mudar o valor vale para os meses ainda não confirmados; os já confirmados ficam como
          foram.
        </p>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" class="button button-primary">
          Salvar
        </button>
        {item && (
          <button type="button" class="button button-danger" onClick={remove}>
            {confirmingDelete ? 'Toque de novo para excluir' : 'Excluir fixo'}
          </button>
        )}
      </form>
    </BottomSheet>
  );
}
