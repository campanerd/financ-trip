import { MAX_TRIP_MONTHS, withDepartureMonth, withMonths, withReserve } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { messageOf } from '../id';
import { appData, updateTrip } from '../state/store';
import { ReserveField } from './ReserveField';

// Quantos meses, quando vai e a reserva de emergência. Cada mudança salva na hora.
export function TripPlanCard() {
  const plan = appData.value.trip;
  const [error, setError] = useState<string>();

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
            try {
              updateTrip((current) => withDepartureMonth(current, value || undefined));
              setError(undefined);
            } catch (failure) {
              setError(messageOf(failure));
            }
          }}
        />
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <ReserveField
        id="trip-reserve"
        base="os gastos mensais e únicos"
        reserve={plan.reserve}
        onChange={(reserve) => updateTrip((current) => withReserve(current, reserve))}
      />
    </section>
  );
}
