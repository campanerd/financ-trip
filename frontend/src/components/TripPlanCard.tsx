import { MAX_TRIP_MONTHS, withDepartureMonth, withMonths, withReserve } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { messageOf } from '../id';
import { describeTripPlan } from '../planSummary';
import { appData, foreignCurrency, updateTrip } from '../state/store';
import { CollapsibleCard } from './CollapsibleCard';
import { DestinationFields } from './DestinationFields';
import type { PlanCardProps } from './PlanCardProps';
import { ReserveField } from './ReserveField';

// Para onde vai, quantos meses, quando vai e a reserva de emergência. Cada mudança salva na hora.
// Com o plano já configurado, abre recolhido, mostrando só o resumo.
export function TripPlanCard({ startCollapsed, onCollapse }: PlanCardProps) {
  const plan = appData.value.trip;
  const [error, setError] = useState<string>();

  return (
    <CollapsibleCard
      label="Plano da viagem"
      title="Plano"
      summary={describeTripPlan(plan, foreignCurrency.value)}
      startCollapsed={startCollapsed}
      onCollapse={onCollapse}
    >
      <DestinationFields />

      <div class="setting-row setting-block">
        <div>
          <p class="setting-title">
            {plan.destination ? `Tempo em ${plan.destination}` : 'Tempo de viagem'}
          </p>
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

      {/* Remonta ao trocar a moeda do destino: o valor da reserva pode ter sido convertido */}
      <ReserveField
        key={foreignCurrency.value}
        id="trip-reserve"
        base="os gastos mensais e únicos"
        reserve={plan.reserve}
        onChange={(reserve) => updateTrip((current) => withReserve(current, reserve))}
      />
    </CollapsibleCard>
  );
}
