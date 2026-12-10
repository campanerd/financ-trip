import { availableGoalTypes, type GoalType, MAX_GOAL_NAME_LENGTH } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { goalLabels } from '../goalLabels';
import { messageOf } from '../id';
import { appData, createNewGoal } from '../state/store';
import { Icon } from './Icon';

// Escolha do tipo da meta nova. Viagem, carro e imóvel valem na hora (uma de cada); a meta livre
// ("Outra") pede um nome antes. Só aparecem os tipos que ainda dá para criar.
export function NewGoalForm({ onCreated }: { onCreated: (id: string) => void }) {
  const types = availableGoalTypes(appData.value.goals);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();

  const create = (type: GoalType, goalName?: string) => {
    try {
      onCreated(createNewGoal({ type, name: goalName }));
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  if (naming) {
    return (
      <form
        class="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          create('other', name);
        }}
      >
        <div class="field">
          <label class="field-label" for="goal-name">
            Nome da meta
          </label>
          <input
            id="goal-name"
            class="input"
            maxLength={MAX_GOAL_NAME_LENGTH}
            placeholder="Ex.: fim de ano, reserva, curso"
            value={name}
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </div>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" class="button button-primary">
          Criar meta
        </button>
        <button type="button" class="button button-secondary" onClick={() => setNaming(false)}>
          Voltar
        </button>
      </form>
    );
  }

  return (
    <div class="goal-choice">
      {types.map((type) => (
        <button
          key={type}
          type="button"
          class="goal-choice-option"
          onClick={() => (type === 'other' ? setNaming(true) : create(type))}
        >
          <Icon name={goalLabels[type].icon} size={28} />
          {goalLabels[type].option}
        </button>
      ))}
    </div>
  );
}
