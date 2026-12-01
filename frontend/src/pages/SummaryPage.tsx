import { Icon } from '../components/Icon';
import { RateCard } from '../components/RateCard';

// Visão geral: saldo, meta da viagem e confirmações pendentes (entram nas próximas tasks)
export function SummaryPage() {
  return (
    <>
      <RateCard />
      <section class="card rise">
        <div class="empty-state">
          <div class="empty-state-icon">
            <Icon name="summary" size={28} />
          </div>
          <h2 class="empty-state-title">Seu resumo aparece aqui</h2>
          <p class="empty-state-text">
            Saldo do mês, quanto falta para a viagem e o que precisa de confirmação.
          </p>
        </div>
      </section>
    </>
  );
}
