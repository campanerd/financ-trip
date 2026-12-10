import {
  assetGoal,
  type AssetGoalType,
  costForMonth,
  format,
  type GoalType,
  isZeroTotals,
  monthlySaving,
  type OneOffCost,
  type TripCost,
  tripSchedule,
  yearMonthOf,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { AssetPlanCard } from '../components/AssetPlanCard';
import { GoalProjection } from '../components/GoalProjection';
import { TripSimulationCard } from '../components/TripSimulationCard';
import { GoalTypeChoice } from '../components/GoalTypeChoice';
import { Icon } from '../components/Icon';
import { OneOffSheet } from '../components/OneOffSheet';
import type { PlanCardProps } from '../components/PlanCardProps';
import { ProgressRing } from '../components/ProgressRing';
import { TransactionSheet } from '../components/TransactionSheet';
import { TripCostSheet } from '../components/TripCostSheet';
import { TripPlanCard } from '../components/TripPlanCard';
import { formatPercent, formatShortMonth } from '../format';
import { goalLabels } from '../goalLabels';
import {
  appData,
  formatDisplay,
  formatTotals,
  confirmGoalPlan,
  goalDeadline,
  goalOverview,
  goalPlanConfirmed,
  goalType,
  today,
  totalsToDisplay,
  tripOverview,
} from '../state/store';

// A tela da meta: antes de tudo, a escolha do tipo. Depois, o topo é igual para qualquer tipo e o
// plano muda com o tipo escolhido (trocar o tipo fica em Ajustes).
export function GoalPage() {
  const type = goalType.value;
  if (type === 'unchosen') {
    return <GoalTypeChoice />;
  }
  return (
    <>
      <GoalHero />
      <GoalProjection />
      {type === 'trip' && <TripSimulationCard />}
      <GoalSections type={type} />
    </>
  );
}

// O plano do tipo escolhido. Cada tipo de bem tem o seu plano, então trocar de um bem para outro
// monta a parte de baixo de novo (`key`), com os campos já preenchidos com o plano do novo tipo.
function GoalSections({ type }: { type: GoalType }) {
  return type === 'trip' ? <TripSections /> : <AssetSections key={type} type={type} />;
}

function GoalHero() {
  const labels = goalLabels[goalType.value];
  const { total, fund, status } = goalOverview.value;
  const [saving, setSaving] = useState(false);
  const hasGoal = status ? status.goal.cents > 0 : !isZeroTotals(total);
  const reached = !!status && hasGoal && status.missing.cents === 0;
  const deadline = goalDeadline.value;
  const advice =
    status && deadline ? monthlySaving(status.missing, yearMonthOf(today()), deadline) : undefined;

  return (
    <>
      <section class="card trip-hero rise" aria-label={labels.hero}>
        <div class="trip-hero-top">
          <ProgressRing
            progress={status?.progress ?? 0}
            label={status ? `${Math.round(status.progress * 100)}%` : '—'}
            caption="da meta"
          />
          <div class="trip-hero-text">
            <p class="trip-hero-label">
              {!hasGoal ? 'Monte o plano abaixo' : reached ? 'Meta batida!' : 'Falta juntar'}
            </p>
            <p class="trip-hero-value num">
              {status ? format(reached ? status.surplus : status.missing) : '—'}
            </p>
            {reached && status.surplus.cents > 0 && <p class="trip-hero-sub">de sobra</p>}
            <p class="trip-hero-sub">
              Caixinha <strong class="num">{formatTotals(fund)}</strong>
              <br />
              Meta <strong class="num">{formatTotals(total)}</strong>
            </p>
          </div>
        </div>
        {advice && deadline && (
          <p class="trip-hero-advice">
            {advice.kind === 'save' ? (
              <>
                Para bater a meta até <strong>{formatShortMonth(deadline)}</strong>, guarde{' '}
                <strong class="num">{format(advice.perMonth)}</strong> por mês ({advice.months}{' '}
                {advice.months === 1 ? 'mês' : 'meses'}).
              </>
            ) : (
              <>
                O mês da meta (<strong>{formatShortMonth(deadline)}</strong>) já passou e ainda
                falta juntar.
              </>
            )}
          </p>
        )}
        <button type="button" class="button button-light" onClick={() => setSaving(true)}>
          <Icon name="saving" size={20} />
          {labels.save}
        </button>
      </section>
      {saving && (
        <TransactionSheet
          defaultKind="saving"
          defaultDate={today()}
          onClose={() => setSaving(false)}
        />
      )}
    </>
  );
}

const CONFIRM_PLAN_LABEL = 'Confirmar';

// Onde fica e como fecha o cartão do plano. Antes de confirmado: aberto, no topo, porque é por ele
// que se começa, e só fecha pelo botão Confirmar. Ao confirmar, recolhe e vai para o fim da tela,
// deixando em cima o que se acompanha no dia a dia; daí em diante abre e fecha por Editar e Fechar.
// Muda de lugar só ao abrir a tela ou ao fechar o plano, nunca enquanto a pessoa digita.
function useGoalPlanCard(): { planAtEnd: boolean; planCardProps: PlanCardProps } {
  const [planAtEnd, setPlanAtEnd] = useState(() => goalPlanConfirmed(appData.value));
  const closeAndConfirmPlan = () => {
    confirmGoalPlan();
    setPlanAtEnd(true);
  };

  return {
    planAtEnd,
    planCardProps: {
      startCollapsed: planAtEnd,
      confirmLabel: goalPlanConfirmed(appData.value) ? undefined : CONFIRM_PLAN_LABEL,
      onCollapse: closeAndConfirmPlan,
    },
  };
}

function TripSections() {
  const plan = appData.value.trip;
  const { goal } = tripOverview.value;
  const [editingCost, setEditingCost] = useState<TripCost | 'new' | null>(null);
  const { planAtEnd, planCardProps } = useGoalPlanCard();
  const planCard = <TripPlanCard {...planCardProps} />;

  return (
    <>
      {!planAtEnd && planCard}

      <section class="card list-card rise" aria-label="Gastos por mês">
        <div class="card-head card-head-padded">
          <h2 class="card-title">Gastos por mês</h2>
          <button type="button" class="chip-button" onClick={() => setEditingCost('new')}>
            <Icon name="plus" size={16} />
            Gasto
          </button>
        </div>
        {plan.monthlyCosts.length === 0 ? (
          <p class="list-empty">
            Aluguel, comida, transporte, telefone... o que você espera gastar todo mês{' '}
            {plan.destination ? `em ${plan.destination}` : 'na viagem'}.
          </p>
        ) : (
          plan.monthlyCosts.map((cost) => {
            const first = costForMonth(cost, cost.startMonth) ?? cost.versions[0].amount;
            const changes = cost.versions.length - 1;
            return (
              <button key={cost.id} type="button" class="row" onClick={() => setEditingCost(cost)}>
                <span class="row-icon" data-kind="expense">
                  <Icon name="month" size={20} />
                </span>
                <span class="row-main">
                  <span class="row-title">{cost.name}</span>
                  <span class="row-sub">
                    {cost.startMonth === 1 && !cost.endMonth
                      ? 'Todos os meses'
                      : `Mês ${cost.startMonth} a ${cost.endMonth ?? plan.months}`}
                    {changes > 0 && ` · muda ${changes}x`}
                  </span>
                </span>
                <span class="row-amount num">
                  {formatDisplay(first)}
                  <small>por mês</small>
                </span>
              </button>
            );
          })
        )}
      </section>

      <OneOffCard
        plan="trip"
        title="Gastos únicos"
        empty="Passagem, caução do aluguel, seguro, documentos."
        costs={plan.oneOffCosts}
      />

      {plan.monthlyCosts.length > 0 && <ScheduleCard />}

      <section class="card rise" aria-label="Como a meta é calculada">
        <h2 class="card-title">Como a meta é calculada</h2>
        <dl class="breakdown">
          <div>
            <dt>
              Custo de vida ({plan.months} {plan.months === 1 ? 'mês' : 'meses'})
            </dt>
            <dd class="num">{formatTotals(goal.livingCosts)}</dd>
          </div>
          <div>
            <dt>Gastos únicos</dt>
            <dd class="num">{formatTotals(goal.oneOffCosts)}</dd>
          </div>
          <div>
            <dt>Reserva de emergência</dt>
            <dd class="num">{formatTotals(goal.reserve)}</dd>
          </div>
          <div class="breakdown-total">
            <dt>Meta</dt>
            <dd class="num">{formatTotals(goal.total)}</dd>
          </div>
        </dl>
      </section>

      {planAtEnd && planCard}

      {editingCost && (
        <TripCostSheet
          cost={editingCost === 'new' ? undefined : editingCost}
          onClose={() => setEditingCost(null)}
        />
      )}
    </>
  );
}

function AssetSections({ type }: { type: AssetGoalType }) {
  const labels = goalLabels[type];
  const plan = appData.value.assets[type];
  const goal = assetGoal(plan);
  const { planAtEnd, planCardProps } = useGoalPlanCard();
  const planCard = <AssetPlanCard type={type} {...planCardProps} />;

  return (
    <>
      {!planAtEnd && planCard}

      <OneOffCard
        plan="asset"
        title="Custos extras"
        empty="Documentação, seguro, taxas, mudança, reforma..."
        costs={plan.extraCosts}
      />

      <section class="card rise" aria-label="Como a meta é calculada">
        <h2 class="card-title">Como a meta é calculada</h2>
        <dl class="breakdown">
          <div>
            <dt>
              {plan.payment.kind === 'down'
                ? `Entrada (${formatPercent(plan.payment.percent)} do valor)`
                : labels.valueLabel}
            </dt>
            <dd class="num">{formatTotals(goal.assetCost)}</dd>
          </div>
          <div>
            <dt>Custos extras</dt>
            <dd class="num">{formatTotals(goal.extraCosts)}</dd>
          </div>
          <div>
            <dt>Reserva de emergência</dt>
            <dd class="num">{formatTotals(goal.reserve)}</dd>
          </div>
          <div class="breakdown-total">
            <dt>Meta</dt>
            <dd class="num">{formatTotals(goal.total)}</dd>
          </div>
        </dl>
      </section>

      {planAtEnd && planCard}
    </>
  );
}

// Lista de gastos de uma vez só: gastos únicos da viagem ou custos extras de um bem
function OneOffCard({
  plan,
  title,
  empty,
  costs,
}: {
  plan: 'trip' | 'asset';
  title: string;
  empty: string;
  costs: readonly OneOffCost[];
}) {
  const [editing, setEditing] = useState<OneOffCost | 'new' | null>(null);
  const icon = goalLabels[goalType.value].icon;

  return (
    <>
      <section class="card list-card rise" aria-label={title}>
        <div class="card-head card-head-padded">
          <h2 class="card-title">{title}</h2>
          <button type="button" class="chip-button" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} />
            {plan === 'trip' ? 'Gasto' : 'Custo'}
          </button>
        </div>
        {costs.length === 0 ? (
          <p class="list-empty">{empty}</p>
        ) : (
          costs.map((cost) => (
            <button key={cost.id} type="button" class="row" onClick={() => setEditing(cost)}>
              <span class="row-icon" data-kind="saving">
                <Icon name={icon} size={20} />
              </span>
              <span class="row-main">
                <span class="row-title">{cost.name}</span>
                <span class="row-sub">Uma vez</span>
              </span>
              <span class="row-amount num">{formatDisplay(cost.amount)}</span>
            </button>
          ))
        )}
      </section>
      {editing && (
        <OneOffSheet
          plan={plan}
          cost={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

// Barras do mês a mês: mostra onde o gasto muda ao longo da estadia
function ScheduleCard() {
  const schedule = tripSchedule(appData.value.trip).map((item) => ({
    ...item,
    value: totalsToDisplay(item.totals),
  }));
  const max = Math.max(1, ...schedule.map((item) => item.value?.cents ?? 0));

  return (
    <section class="card rise" aria-label="Mês a mês">
      <h2 class="card-title">Mês a mês</h2>
      <ol class="bars">
        {schedule.map((item) => (
          <li key={item.month} class="bar-row">
            <span class="bar-label">
              {item.calendarMonth ? formatShortMonth(item.calendarMonth) : `Mês ${item.month}`}
            </span>
            <span class="bar-track">
              <span
                class="bar-fill"
                style={{ width: `${((item.value?.cents ?? 0) / max) * 100}%` }}
              />
            </span>
            <span class="bar-value num">{item.value ? format(item.value) : '—'}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
