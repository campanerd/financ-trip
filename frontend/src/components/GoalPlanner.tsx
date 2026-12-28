import { format, monthlySaving, yearMonthOf } from '@financ-trip/backend';
import { useId, useState } from 'preact/hooks';
import { formatShortMonth } from '../format';
import { activeGrowth, goalDeadline, goalOverview, goalType, today } from '../state/store';
import { GoalProjection } from './GoalProjection';
import { TripSimulationCard } from './TripSimulationCard';

// Cartão "Planejar": as contas da meta num lugar só, uma de cada vez, em vez de três cartões
// empilhados. Só aparecem as abas que têm o que mostrar.

type Tab = 'saving' | 'projection' | 'simulation';

const tabNames: Record<Tab, string> = {
  saving: 'Prazo',
  projection: 'Projeção',
  simulation: 'Simulação',
};

function availableTabs(): Tab[] {
  const { status } = goalOverview.value;
  if (!status || status.goal.cents === 0) {
    return [];
  }
  const missing = status.missing.cents > 0;
  const tabs: Tab[] = [];
  if (missing && goalDeadline.value) {
    tabs.push('saving');
  }
  if (missing) {
    tabs.push('projection');
  }
  if (goalType.value === 'trip') {
    tabs.push('simulation');
  }
  return tabs;
}

export function GoalPlanner() {
  const id = useId();
  const [chosen, setChosen] = useState<Tab | undefined>(undefined);
  const tabs = availableTabs();
  if (tabs.length === 0) {
    return null;
  }
  // A aba escolhida pode sumir (ex.: a meta foi batida): volta para a primeira
  const tab = chosen && tabs.includes(chosen) ? chosen : tabs[0];

  return (
    <section class="card rise" aria-label="Planejar">
      <h2 class="card-title">Planejar</h2>
      {tabs.length > 1 && (
        <div class="choice-row planner-tabs" role="tablist" aria-label="Contas da meta">
          {tabs.map((option) => (
            <button
              key={option}
              id={`${id}-${option}`}
              type="button"
              role="tab"
              class="choice"
              aria-selected={option === tab}
              aria-controls={`${id}-panel`}
              onClick={() => setChosen(option)}
            >
              {tabNames[option]}
            </button>
          ))}
        </div>
      )}
      <div
        id={`${id}-panel`}
        class="planner-panel"
        role="tabpanel"
        aria-label={tabNames[tab]}
        aria-labelledby={tabs.length > 1 ? `${id}-${tab}` : undefined}
      >
        {tab === 'saving' && <SavingAdvice />}
        {tab === 'projection' && <GoalProjection />}
        {tab === 'simulation' && <TripSimulationCard />}
      </div>
    </section>
  );
}

// Quanto guardar por mês para bater a meta até o prazo
function SavingAdvice() {
  const { status } = goalOverview.value;
  const deadline = goalDeadline.value;
  const advice =
    status && deadline
      ? monthlySaving(status.missing, yearMonthOf(today()), deadline, activeGrowth.value)
      : undefined;
  if (!advice || !deadline) {
    return null;
  }
  const earns = (activeGrowth.value?.monthly ?? 1) > 1;
  return (
    <p class="saving-advice">
      {advice.kind === 'save' ? (
        <>
          Para bater a meta até <strong>{formatShortMonth(deadline)}</strong>, guarde{' '}
          <strong class="num">{format(advice.perMonth)}</strong> por mês ({advice.months}{' '}
          {advice.months === 1 ? 'mês' : 'meses'}
          {earns ? ', contando o rendimento' : ''}).
        </>
      ) : advice.kind === 'covered' ? (
        <>
          Só com o rendimento da caixinha, a meta bate até{' '}
          <strong>{formatShortMonth(deadline)}</strong>, sem guardar mais nada.
        </>
      ) : (
        <>
          O mês da meta (<strong>{formatShortMonth(deadline)}</strong>) já passou e ainda falta
          juntar.
        </>
      )}
    </p>
  );
}
