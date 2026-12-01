import {
  amountToInput,
  type Currency,
  type DueItem,
  type IsoDate,
  money,
  parseAmount,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { formatShortDate } from '../format';
import { messageOf } from '../id';
import {
  confirmDueItem,
  dismissDueItem,
  formatDisplay,
  postponeDueItem,
  today,
} from '../state/store';
import { BottomSheet } from './BottomSheet';
import { MoneyField } from './MoneyField';

// Data daqui a alguns dias, para sugerir no "Ainda não"
function daysFrom(date: IsoDate, days: number): IsoDate {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(year, month - 1, day + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
}

// Tudo o que dá para fazer com uma previsão: confirmar (com outro valor se precisar), adiar ou cancelar
export function DueActionSheet({ item, onClose }: { item: DueItem; onClose: () => void }) {
  const isIncome = item.kind === 'income';
  const todayDate = today();
  const [amount, setAmount] = useState(amountToInput(item.amount.cents));
  const [currency, setCurrency] = useState<Currency>(item.amount.currency);
  const [date, setDate] = useState<IsoDate>(todayDate);
  const [newDate, setNewDate] = useState<IsoDate>(
    daysFrom(item.dueDate > todayDate ? item.dueDate : todayDate, 3),
  );
  const [error, setError] = useState<string>();
  const [confirmingDismiss, setConfirmingDismiss] = useState(false);

  const run = (action: () => void) => {
    try {
      action();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const confirm = (event: Event) => {
    event.preventDefault();
    run(() => confirmDueItem(item, date, money(parseAmount(amount), currency)));
  };

  const dismiss = () => {
    if (!confirmingDismiss) {
      setConfirmingDismiss(true);
      return;
    }
    run(() => dismissDueItem(item));
  };

  return (
    <BottomSheet title={item.description} onClose={onClose}>
      <p class="sheet-lead">
        {isIncome ? 'Previsto para receber' : 'Previsto para pagar'} em{' '}
        {formatShortDate(item.dueDate)}: <strong class="num">{formatDisplay(item.amount)}</strong>
      </p>

      <form class="form" onSubmit={confirm} noValidate>
        <MoneyField
          id="due-amount"
          label={isIncome ? 'Valor recebido' : 'Valor pago'}
          amount={amount}
          currency={currency}
          onAmount={setAmount}
          onCurrency={setCurrency}
        />
        <div class="field">
          <label class="field-label" for="due-date">
            {isIncome ? 'Recebido em' : 'Pago em'}
          </label>
          <input
            id="due-date"
            class="input"
            type="date"
            value={date}
            onInput={(event) => setDate(event.currentTarget.value)}
          />
        </div>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" class="button button-primary">
          {isIncome ? 'Confirmar recebimento' : 'Confirmar pagamento'}
        </button>
      </form>

      <div class="sheet-section">
        <p class="sheet-section-title">Ainda não?</p>
        <div class="inline-form">
          <input
            aria-label="Nova data"
            class="input"
            type="date"
            value={newDate}
            onInput={(event) => setNewDate(event.currentTarget.value)}
          />
          <button
            type="button"
            class="button button-secondary"
            onClick={() => run(() => postponeDueItem(item, newDate))}
          >
            Mudar a data
          </button>
        </div>
        <button type="button" class="button button-danger" onClick={dismiss}>
          {confirmingDismiss
            ? 'Toque de novo para confirmar'
            : item.origin === 'planned'
              ? 'Cancelar previsão'
              : 'Pular este mês'}
        </button>
      </div>
    </BottomSheet>
  );
}
