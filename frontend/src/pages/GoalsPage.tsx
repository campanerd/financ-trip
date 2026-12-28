import { availableGoalTypes, findGoal, format } from '@financ-trip/backend';
import { computed } from '@preact/signals';
import { useState } from 'preact/hooks';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { NewGoalForm } from '../components/NewGoalForm';
import { ProgressRing } from '../components/ProgressRing';
import { formatShortMonth } from '../format';
import { goalNameOf, tripStageOf } from '../goalLabels';
import { navigate, openGoalId, route } from '../router';
import { appData, currentTripProgress, goalOverviews, mainGoal } from '../state/store';
import { GoalPage } from './GoalPage';

// A meta aberta na aba Metas (#/metas/<id>), se ela existe
export const openedGoal = computed(() =>
  route.value === 'goals' ? findGoal(appData.value.goals, openGoalId.value) : undefined,
);

// Aba Metas: a lista, ou a tela de uma meta quando ela está aberta
export function GoalsPage() {
  return openedGoal.value ? <GoalPage /> : <GoalList />;
}

const openGoal = (id: string) => navigate('goals', id);

function GoalList() {
  const overviews = goalOverviews.value;
  const [adding, setAdding] = useState(false);

  // Sem meta ainda: a escolha da primeira já na tela
  if (overviews.length === 0) {
    return (
      <section class="card rise" aria-label="Escolha da meta">
        <h2 class="card-title">Qual é a sua meta?</h2>
        <p class="setting-sub">
          Escolha para que você está juntando dinheiro. Depois dá para criar outras metas, cada uma
          com a sua caixinha.
        </p>
        <NewGoalForm onCreated={openGoal} />
      </section>
    );
  }

  const canAdd = availableGoalTypes(appData.value.goals).length > 0;
  const mainId = mainGoal.value?.id;
  const destination = appData.value.trip.destination;

  return (
    <>
      <section class="card list-card rise" aria-label="Suas metas">
        <div class="card-head card-head-padded">
          <h2 class="card-title">Suas metas</h2>
          {canAdd && (
            <button type="button" class="chip-button" onClick={() => setAdding(true)}>
              <Icon name="plus" size={16} />
              Meta
            </button>
          )}
        </div>
        {overviews.map(({ goal, status, deadline }) => {
          const name = goalNameOf(goal, destination);
          const started = goal.type === 'trip' ? currentTripProgress() : undefined;
          const hasGoal = !started && !!status && status.goal.cents > 0;
          const reached = hasGoal && status.missing.cents === 0;
          const percent = hasGoal ? Math.round(status.progress * 100) : undefined;
          const state = started
            ? tripStageOf(started)
            : !hasGoal
              ? 'Monte o plano'
              : reached
                ? 'Meta batida!'
                : `Falta ${format(status.missing)}`;
          return (
            <button
              key={goal.id}
              type="button"
              class="row goal-row goal-row-lg"
              onClick={() => openGoal(goal.id)}
            >
              <ProgressRing
                size={64}
                stroke={6}
                description={started && tripStageOf(started)}
                progress={started ? started.month / started.months : hasGoal ? status.progress : 0}
                label={
                  started
                    ? `${started.month}/${started.months}`
                    : percent !== undefined
                      ? `${percent}%`
                      : '—'
                }
              />
              <span class="row-main">
                <span class="row-title">
                  {name}
                  {goal.id === mainId && overviews.length > 1 && (
                    <span class="goal-star" title="Meta principal">
                      <Icon name="star-filled" size={14} />
                      <span class="visually-hidden">, meta principal</span>
                    </span>
                  )}
                </span>
                <span class="row-sub">
                  {state}
                  {deadline && ` · ${formatShortMonth(deadline)}`}
                </span>
              </span>
              <Icon name="chevron-right" size={20} />
            </button>
          );
        })}
      </section>

      {adding && (
        <BottomSheet title="Nova meta" onClose={() => setAdding(false)}>
          <NewGoalForm onCreated={openGoal} />
        </BottomSheet>
      )}
    </>
  );
}
