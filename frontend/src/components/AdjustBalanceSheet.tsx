import { type Currency, format, type Goal, money, parseAmount } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { messageOf } from '../id';
import { activeBalance, adjustFund } from '../state/store';
import { BottomSheet } from './BottomSheet';
import { MoneyField } from './MoneyField';

// "Ajustar saldo": a pessoa digita o que o banco mostra e a diferença vira rendimento
export function AdjustBalanceSheet({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const { balance } = activeBalance.value;
  const held = Object.keys(balance) as Currency[];
  const [currency, setCurrency] = useState<Currency>(
    held.length === 1 ? held[0] : held.includes('BRL') || held.length === 0 ? 'BRL' : held[0],
  );
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string>();
  const estimated = money(balance[currency] ?? 0, currency);

  const submit = (event: Event) => {
    event.preventDefault();
    try {
      adjustFund(goal.id, money(parseAmount(amount), currency));
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <BottomSheet title="Ajustar saldo" onClose={onClose}>
      <form class="form" onSubmit={submit} noValidate>
        <MoneyField
          id="bank-balance"
          label="Quanto o banco mostra hoje"
          amount={amount}
          currency={currency}
          onAmount={setAmount}
          onCurrency={setCurrency}
        />
        <p class="field-hint">
          Pela conta do app, há {format(estimated)}
          {held.length > 1 ? ' nessa moeda' : ''}. A diferença entra como rendimento, sem mexer no
          saldo do mês.
        </p>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" class="button button-primary">
          Ajustar
        </button>
      </form>
    </BottomSheet>
  );
}
