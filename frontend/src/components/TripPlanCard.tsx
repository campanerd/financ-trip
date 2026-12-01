import {
  amountToInput,
  type Currency,
  MAX_TRIP_MONTHS,
  money,
  parseAmount,
  type Reserve,
  withDepartureMonth,
  withMonths,
  withReserve,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { formatPercent } from '../format';
import { messageOf } from '../id';
import { appData, displayCurrency, updateTrip } from '../state/store';
import { type Choice, ChoiceRow } from './ChoiceRow';
import { MoneyField } from './MoneyField';

type ReserveKind = Reserve['kind'];

const reserveKinds: Choice<ReserveKind>[] = [
  { value: 'none', label: 'Nenhuma' },
  { value: 'percent', label: '%' },
  { value: 'fixed', label: 'Valor' },
];

// Quantos meses, quando vai e a reserva de emergência. Cada mudança salva na hora.
export function TripPlanCard() {
  const plan = appData.value.trip;
  const reserve = plan.reserve;
  // O tipo escolhido fica na tela mesmo antes de ter um valor válido para salvar
  const [kind, setKind] = useState<ReserveKind>(reserve.kind);
  const [percent, setPercent] = useState(
    reserve.kind === 'percent' ? String(reserve.percent).replace('.', ',') : '10',
  );
  const [fixedAmount, setFixedAmount] = useState(
    reserve.kind === 'fixed' ? amountToInput(reserve.amount.cents) : '',
  );
  const [fixedCurrency, setFixedCurrency] = useState<Currency>(
    reserve.kind === 'fixed' ? reserve.amount.currency : displayCurrency.value,
  );
  const [error, setError] = useState<string>();

  const attempt = (action: () => void) => {
    try {
      action();
      setError(undefined);
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const savePercent = (text: string) =>
    attempt(() =>
      updateTrip((current) =>
        withReserve(current, { kind: 'percent', percent: Number(text.replace(',', '.')) }),
      ),
    );

  const saveFixed = (text: string, currency: Currency) =>
    attempt(() =>
      updateTrip((current) =>
        withReserve(current, { kind: 'fixed', amount: money(parseAmount(text), currency) }),
      ),
    );

  const changeKind = (next: ReserveKind) => {
    setKind(next);
    if (next === 'none') {
      attempt(() => updateTrip((current) => withReserve(current, { kind: 'none' })));
    } else if (next === 'percent') {
      savePercent(percent);
    } else if (fixedAmount.trim()) {
      saveFixed(fixedAmount, fixedCurrency);
    } else {
      setError(undefined);
    }
  };

  return (
    <section class="card rise" aria-label="Plano da viagem">
      <h2 class="card-title">Plano</h2>

      <div class="setting-row">
        <div>
          <p class="setting-title">Tempo em Bragança</p>
          <p class="setting-sub">Quantos meses a meta precisa cobrir</p>
        </div>
        <div class="stepper" role="group" aria-label="Meses de estadia">
          <button
            type="button"
            aria-label="Menos um mês"
            disabled={plan.months <= 1}
            onClick={() => updateTrip((current) => withMonths(current, current.months - 1))}
          >
            −
          </button>
          <span class="stepper-value num" aria-live="polite">
            {plan.months} {plan.months === 1 ? 'mês' : 'meses'}
          </span>
          <button
            type="button"
            aria-label="Mais um mês"
            disabled={plan.months >= MAX_TRIP_MONTHS}
            onClick={() => updateTrip((current) => withMonths(current, current.months + 1))}
          >
            +
          </button>
        </div>
      </div>

      <div class="field setting-block">
        <label class="field-label" for="trip-departure">
          Mês da ida (opcional)
        </label>
        <input
          id="trip-departure"
          class="input"
          type="month"
          value={plan.departureMonth ?? ''}
          onInput={(event) => {
            const value = event.currentTarget.value;
            attempt(() => updateTrip((current) => withDepartureMonth(current, value || undefined)));
          }}
        />
      </div>

      <div class="field setting-block">
        <span class="field-label">Reserva de emergência</span>
        <ChoiceRow
          label="Tipo de reserva"
          options={reserveKinds}
          value={kind}
          onChange={changeKind}
        />
        {kind === 'percent' && (
          <div class="inline-form">
            <input
              aria-label="Percentual da reserva"
              class="input"
              inputMode="decimal"
              value={percent}
              onInput={(event) => {
                setPercent(event.currentTarget.value);
                savePercent(event.currentTarget.value);
              }}
            />
            <span class="inline-suffix">% do total</span>
          </div>
        )}
        {kind === 'fixed' && (
          <MoneyField
            id="trip-reserve"
            label="Valor da reserva"
            amount={fixedAmount}
            currency={fixedCurrency}
            onAmount={(value) => {
              setFixedAmount(value);
              saveFixed(value, fixedCurrency);
            }}
            onCurrency={(currency) => {
              setFixedCurrency(currency);
              if (fixedAmount.trim()) {
                saveFixed(fixedAmount, currency);
              }
            }}
          />
        )}
        {kind === 'percent' && reserve.kind === 'percent' && !error && (
          <p class="field-hint">
            {formatPercent(reserve.percent)} a mais sobre os gastos mensais e únicos.
          </p>
        )}
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
