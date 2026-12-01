import { Icon } from '../components/Icon';

// Controle do mês: entradas, saídas, previstas e contas fixas (entram nas próximas tasks)
export function MonthPage() {
  return (
    <section class="card rise">
      <div class="empty-state">
        <div class="empty-state-icon">
          <Icon name="month" size={28} />
        </div>
        <h2 class="empty-state-title">Nenhum lançamento ainda</h2>
        <p class="empty-state-text">O que entra e sai no mês vai aparecer aqui.</p>
      </div>
    </section>
  );
}
