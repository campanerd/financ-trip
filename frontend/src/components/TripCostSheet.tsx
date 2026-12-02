import {
  changeCostFrom,
  createTripCost,
  type Currency,
  format,
  money,
  parseAmount,
  renameTripCost,
  type TripCost,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { messageOf, newId } from '../id';
import { appData, deleteTripCost, foreignCurrency, saveTripCost } from '../state/store';
import { BottomSheet } from './BottomSheet';
import { MoneyField } from './MoneyField';

// Gasto mensal da viagem. Ao editar, o valor muda "a partir do mês X", sem mexer nos meses anteriores.
export function TripCostSheet({ cost, onClose }: { cost?: TripCost; onClose: () => void }) {
  const months = appData.value.trip.months;
  const [name, setName] = useState(cost?.name ?? '');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(
    cost?.versions[0].amount.currency ?? foreignCurrency.value,
  );
  const [startMonth, setStartMonth] = useState(String(cost?.startMonth ?? 1));
  const [endMonth, setEndMonth] = useState(cost?.endMonth ? String(cost.endMonth) : '');
  const [changeFrom, setChangeFrom] = useState(String(Math.min(months, 2)));
  const [newAmount, setNewAmount] = useState('');
  const [newCurrency, setNewCurrency] = useState<Currency>(
    cost?.versions[cost.versions.length - 1].amount.currency ?? foreignCurrency.value,
  );
  const [error, setError] = useState<string>();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const run = (action: () => void) => {
    try {
      action();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const range = {
    startMonth: Number(startMonth),
    endMonth: endMonth ? Number(endMonth) : undefined,
  };

  const submit = (event: Event) => {
    event.preventDefault();
    run(() =>
      saveTripCost(
        cost
          ? renameTripCost(cost, { name, ...range })
          : createTripCost({
              id: newId(),
              name,
              amount: money(parseAmount(amount), currency),
              ...range,
            }),
      ),
    );
  };

  const applyChange = () => {
    if (cost) {
      run(() =>
        saveTripCost(
          changeCostFrom(cost, Number(changeFrom), money(parseAmount(newAmount), newCurrency)),
        ),
      );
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
    deleteTripCost(cost.id);
    onClose();
  };

  return (
    <BottomSheet title={cost ? cost.name : 'Novo gasto mensal'} onClose={onClose}>
      {cost && (
        <ul class="version-list" aria-label="Valores definidos">
          {cost.versions.map((version, index) => (
            <li key={version.fromMonth}>
              <span class="num">{format(version.amount)}/mês</span>
              <span class="muted">
                {index === 0
                  ? `do mês ${version.fromMonth}`
                  : `a partir do mês ${version.fromMonth}`}
              </span>
            </li>
          ))}
        </ul>
      )}

      <form class="form" onSubmit={submit} noValidate>
        <div class="field">
          <label class="field-label" for="cost-name">
            Nome
          </label>
          <input
            id="cost-name"
            class="input"
            maxLength={60}
            placeholder="Ex.: aluguel, comida, transporte"
            value={name}
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </div>
        {!cost && (
          <MoneyField
            id="cost-amount"
            label="Valor por mês"
            amount={amount}
            currency={currency}
            onAmount={setAmount}
            onCurrency={setCurrency}
          />
        )}
        <div class="field-pair">
          <div class="field">
            <label class="field-label" for="cost-start">
              Do mês
            </label>
            <input
              id="cost-start"
              class="input"
              type="number"
              inputMode="numeric"
              min={1}
              max={months}
              value={startMonth}
              onInput={(event) => setStartMonth(event.currentTarget.value)}
            />
          </div>
          <div class="field">
            <label class="field-label" for="cost-end">
              Até o mês (opcional)
            </label>
            <input
              id="cost-end"
              class="input"
              type="number"
              inputMode="numeric"
              min={1}
              max={months}
              placeholder={`${months}`}
              value={endMonth}
              onInput={(event) => setEndMonth(event.currentTarget.value)}
            />
          </div>
        </div>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" class="button button-primary">
          {cost ? 'Salvar nome e meses' : 'Adicionar gasto'}
        </button>
      </form>

      {cost && (
        <div class="sheet-section">
          <p class="sheet-section-title">Mudar o valor a partir de um mês</p>
          <p class="field-hint">Os meses anteriores continuam com o valor de antes.</p>
          <div class="field">
            <label class="field-label" for="cost-change-from">
              A partir do mês
            </label>
            <input
              id="cost-change-from"
              class="input"
              type="number"
              inputMode="numeric"
              min={1}
              max={months}
              value={changeFrom}
              onInput={(event) => setChangeFrom(event.currentTarget.value)}
            />
          </div>
          <MoneyField
            id="cost-new-amount"
            label="Novo valor por mês"
            amount={newAmount}
            currency={newCurrency}
            onAmount={setNewAmount}
            onCurrency={setNewCurrency}
          />
          <button type="button" class="button button-secondary" onClick={applyChange}>
            Aplicar a partir do mês {changeFrom || '…'}
          </button>
          <button type="button" class="button button-danger" onClick={remove}>
            {confirmingDelete ? 'Toque de novo para excluir' : 'Excluir gasto'}
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
