import {
  amountToInput,
  createOneOffCost,
  type Currency,
  money,
  type OneOffCost,
  parseAmount,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { messageOf, newId } from '../id';
import { deleteOneOffCost, displayCurrency, saveOneOffCost } from '../state/store';
import { BottomSheet } from './BottomSheet';
import { MoneyField } from './MoneyField';

// Gasto que acontece uma vez: passagem, caução do aluguel, seguro, documentos
export function OneOffSheet({ cost, onClose }: { cost?: OneOffCost; onClose: () => void }) {
  const [name, setName] = useState(cost?.name ?? '');
  const [amount, setAmount] = useState(cost ? amountToInput(cost.amount.cents) : '');
  const [currency, setCurrency] = useState<Currency>(
    cost?.amount.currency ?? displayCurrency.value,
  );
  const [error, setError] = useState<string>();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const submit = (event: Event) => {
    event.preventDefault();
    try {
      saveOneOffCost(
        createOneOffCost({
          id: cost?.id ?? newId(),
          name,
          amount: money(parseAmount(amount), currency),
        }),
      );
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const remove = () => {
    if (!cost) {
      return;
    }
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    deleteOneOffCost(cost.id);
    onClose();
  };

  return (
    <BottomSheet title={cost ? 'Editar gasto único' : 'Novo gasto único'} onClose={onClose}>
      <form class="form" onSubmit={submit} noValidate>
        <div class="field">
          <label class="field-label" for="oneoff-name">
            Nome
          </label>
          <input
            id="oneoff-name"
            class="input"
            maxLength={60}
            placeholder="Ex.: passagem, caução, seguro"
            value={name}
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </div>
        <MoneyField
          id="oneoff-amount"
          amount={amount}
          currency={currency}
          onAmount={setAmount}
          onCurrency={setCurrency}
        />
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" class="button button-primary">
          Salvar
        </button>
        {cost && (
          <button type="button" class="button button-danger" onClick={remove}>
            {confirmingDelete ? 'Toque de novo para excluir' : 'Excluir gasto'}
          </button>
        )}
      </form>
    </BottomSheet>
  );
}
