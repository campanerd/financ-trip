import { useState } from 'preact/hooks';
import { navigate } from '../router';
import { appData, isTripStartDue } from '../state/store';
import { TripStartSheet } from './TripStartSheet';

// No Resumo, a partir do dia 1º do mês da ida: convida a levar a viagem para o controle do mês
export function TripStartNotice() {
  const [open, setOpen] = useState(false);
  if (!isTripStartDue()) {
    return null;
  }
  const { goals, trip } = appData.value;
  const tripId = goals.find((goal) => goal.type === 'trip')?.id;

  return (
    <>
      <section class="card pending-card rise" aria-label="Começo da viagem">
        <h2 class="card-title">Chegou a hora da viagem</h2>
        <p class="card-note">
          O plano {trip.destination ? `de ${trip.destination}` : 'da viagem'} pode virar o seu
          controle do mês. Você revisa tudo antes de confirmar.
        </p>
        <div class="pending-actions">
          <button type="button" class="pill pill-primary" onClick={() => setOpen(true)}>
            Revisar e começar
          </button>
          <button type="button" class="pill" onClick={() => navigate('goals', tripId)}>
            Mudar a data
          </button>
        </div>
      </section>
      {open && <TripStartSheet onClose={() => setOpen(false)} />}
    </>
  );
}
