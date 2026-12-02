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
import {
  deleteAssetExtraCost,
  deleteOneOffCost,
  displayCurrency,
  saveAssetExtraCost,
  saveOneOffCost,
} from '../state/store';
import { BottomSheet } from './BottomSheet';
import { MoneyField } from './MoneyField';

type Props = {
  cost?: OneOffCost;
  // Viagem: gasto único. Bem (carro, imóvel, outra): custo extra.
  plan?: 'trip' | 'asset';
  onClose: () => void;
};

const copy = {
  trip: {
    newTitle: 'Novo gasto único',
    editTitle: 'Editar gasto único',
    placeholder: 'Ex.: passagem, caução, seguro',
    remove: 'Excluir gasto',
    save: saveOneOffCost,
    delete: deleteOneOffCost,
  },
  asset: {
    newTitle: 'Novo custo extra',
    editTitle: 'Editar custo extra',
    placeholder: 'Ex.: documentação, seguro, taxas',
    remove: 'Excluir custo',
    save: saveAssetExtraCost,
    delete: deleteAssetExtraCost,
  },
};

// Gasto que acontece uma vez: passagem, caução do aluguel, seguro, documentos (ou, num bem, taxas e documentação)
export function OneOffSheet({ cost, plan = 'trip', onClose }: Props) {
  const text = copy[plan];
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
      text.save(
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
    text.delete(cost.id);
    onClose();
  };

  return (
    <BottomSheet title={cost ? text.editTitle : text.newTitle} onClose={onClose}>
      <form class="form" onSubmit={submit} noValidate>
        <div class="field">
          <label class="field-label" for="oneoff-name">
            Nome
          </label>
          <input
            id="oneoff-name"
            class="input"
            maxLength={60}
            placeholder={text.placeholder}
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
            {confirmingDelete ? 'Toque de novo para excluir' : text.remove}
          </button>
        )}
      </form>
    </BottomSheet>
  );
}
