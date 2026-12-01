import { Icon } from '../components/Icon';

// Planejamento da viagem: meta, gastos fixos e caixinha (entram nas próximas tasks)
export function TripPage() {
  return (
    <section class="card rise">
      <div class="empty-state">
        <div class="empty-state-icon">
          <Icon name="trip" size={28} />
        </div>
        <h2 class="empty-state-title">Monte o plano da viagem</h2>
        <p class="empty-state-text">
          Quantos meses em Bragança, os gastos de cada mês e o que já está na caixinha.
        </p>
      </div>
    </section>
  );
}
