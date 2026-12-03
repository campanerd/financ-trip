import { GOAL_TYPES } from '@financ-trip/backend';
import { goalLabels } from '../goalLabels';
import { selectGoalType } from '../state/store';
import { Icon } from './Icon';

// Primeira escolha do tipo da meta. Enquanto a pessoa não escolhe, a aba é só "Meta" e mostra isto.
// A escolha vale na hora; trocar depois fica em Ajustes, com confirmação.
export function GoalTypeChoice() {
  return (
    <section class="card rise" aria-label="Escolha da meta">
      <h2 class="card-title">Qual é a sua meta?</h2>
      <p class="setting-sub">
        Escolha para que você está juntando dinheiro. Dá para trocar depois, em Ajustes.
      </p>
      <div class="goal-choice">
        {GOAL_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            class="goal-choice-option"
            onClick={() => selectGoalType(type)}
          >
            <Icon name={goalLabels[type].icon} size={28} />
            {goalLabels[type].option}
          </button>
        ))}
      </div>
    </section>
  );
}
