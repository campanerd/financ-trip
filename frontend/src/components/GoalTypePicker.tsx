import { GOAL_TYPES, type GoalType } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { goalLabels } from '../goalLabels';
import { appData, goalHasData, goalType, selectGoalType } from '../state/store';
import { type Choice, ChoiceRow } from './ChoiceRow';

const options: Choice<GoalType>[] = GOAL_TYPES.map((type) => ({
  value: type,
  label: goalLabels[type].option,
}));

// Viagem tem um plano próprio; carro, imóvel e outra dividem o plano de bem
const hasOwnPlan = (type: GoalType) => type === 'trip';

// Escolha do tipo da meta. Trocar entre a viagem e um bem pede confirmação (o plano do outro
// lado fica guardado), mas só quando já existe algo preenchido.
export function GoalTypePicker() {
  const current = goalType.value;
  const [pending, setPending] = useState<GoalType>();

  const choose = (type: GoalType) => {
    if (type === current) {
      setPending(undefined);
      return;
    }
    const switchesPlan = hasOwnPlan(type) !== hasOwnPlan(current);
    if (switchesPlan && goalHasData(appData.value)) {
      setPending(type);
      return;
    }
    selectGoalType(type);
    setPending(undefined);
  };

  const confirm = () => {
    if (pending) {
      selectGoalType(pending);
      setPending(undefined);
    }
  };

  return (
    <section class="card rise" aria-label="Tipo de meta">
      <h2 class="card-title">Tipo de meta</h2>
      <ChoiceRow label="Tipo de meta" options={options} value={current} onChange={choose} />
      {pending && (
        <div class="confirm-box confirm-box-soft" role="alert">
          <p>
            Trocar para <strong>{goalLabels[pending].option}</strong>? O plano{' '}
            {goalLabels[current].planOf} fica guardado e volta se você escolher{' '}
            {goalLabels[current].option} de novo.
          </p>
          <div class="button-stack">
            <button type="button" class="button button-primary" onClick={confirm}>
              Trocar
            </button>
            <button
              type="button"
              class="button button-secondary"
              onClick={() => setPending(undefined)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
