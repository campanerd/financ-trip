import {
  type Category,
  type Currency,
  type DueKind,
  type IsoDate,
  money,
  parseAmount,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { messageOf, newId } from '../id';
import { displayCurrency, savePlannedEntry } from '../state/store';
import { BottomSheet } from './BottomSheet';
import { CategoryField, categoryFor } from './CategoryField';
import { type Choice, ChoiceRow } from './ChoiceRow';
import { MoneyField } from './MoneyField';

const kinds: Choice<DueKind>[] = [
  { value: 'income', label: 'Vai entrar', tone: 'income' },
  { value: 'expense', label: 'Vai sair', tone: 'expense' },
];

// Nova previsão: algo que deve entrar ou sair até uma data, sem mexer no saldo até ser confirmado
export function PlannedSheet({
  defaultDate,
  onClose,
}: {
  defaultDate: IsoDate;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<DueKind>('income');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(displayCurrency.value);
  const [category, setCategory] = useState<Category>();
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState<IsoDate>(defaultDate);
  const [error, setError] = useState<string>();

  const submit = (event: Event) => {
    event.preventDefault();
    try {
      savePlannedEntry({
        id: newId(),
        kind,
        amount: money(parseAmount(amount), currency),
        dueDate,
        description,
        category: categoryFor(kind, category),
      });
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <BottomSheet title="Nova previsão" onClose={onClose}>
      <form class="form" onSubmit={submit} noValidate>
        <ChoiceRow label="Tipo de previsão" options={kinds} value={kind} onChange={setKind} />
        <MoneyField
          id="planned-amount"
          amount={amount}
          currency={currency}
          onAmount={setAmount}
          onCurrency={setCurrency}
        />
        <CategoryField kind={kind} value={category} onChange={setCategory} />
        <div class="field">
          <label class="field-label" for="planned-description">
            Descrição (opcional)
          </label>
          <input
            id="planned-description"
            class="input"
            maxLength={80}
            placeholder={kind === 'income' ? 'Ex.: freela, reembolso' : 'Ex.: passagem, seguro'}
            value={description}
            onInput={(event) => setDescription(event.currentTarget.value)}
          />
        </div>
        <div class="field">
          <label class="field-label" for="planned-date">
            Até quando
          </label>
          <input
            id="planned-date"
            class="input"
            type="date"
            value={dueDate}
            onInput={(event) => setDueDate(event.currentTarget.value)}
          />
          <p class="field-hint">A partir dessa data o Resumo pergunta se já aconteceu.</p>
        </div>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" class="button button-primary">
          Salvar previsão
        </button>
      </form>
    </BottomSheet>
  );
}
