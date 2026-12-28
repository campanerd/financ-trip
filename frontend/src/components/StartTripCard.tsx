import { tripPlanFilled } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { appData } from '../state/store';
import { TripStartSheet } from './TripStartSheet';

// Na tela da viagem: começar antes do dia 1º do mês da ida, para quem quiser se adiantar
export function StartTripCard() {
  const [open, setOpen] = useState(false);
  const plan = appData.value.trip;
  if (!tripPlanFilled(plan)) {
    return null;
  }
  return (
    <section class="card rise" aria-label="Começar a viagem">
      <h2 class="card-title">Quando a viagem começar</h2>
      <p class="card-note">
        A caixinha volta para o saldo e os gastos do plano viram as contas fixas do mês.
      </p>
      <button
        type="button"
        class="button button-secondary trip-start-button"
        disabled={!plan.departureMonth}
        onClick={() => setOpen(true)}
      >
        Começar a viagem
      </button>
      {!plan.departureMonth && <p class="field-hint">Informe antes o mês da ida, no plano.</p>}
      {open && <TripStartSheet onClose={() => setOpen(false)} />}
    </section>
  );
}
