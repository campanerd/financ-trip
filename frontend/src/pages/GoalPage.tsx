import {
  assetGoal,
  type AssetGoalType,
  costForMonth,
  format,
  type Goal,
  isZeroTotals,
  MAX_GOAL_NAME_LENGTH,
  type OneOffCost,
  type TripCost,
  tripSchedule,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { AssetPlanCard } from '../components/AssetPlanCard';
import { GoalPlanner } from '../components/GoalPlanner';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { OneOffSheet } from '../components/OneOffSheet';
import type { PlanCardProps } from '../components/PlanCardProps';
import { ProgressRing } from '../components/ProgressRing';
import { TransactionSheet } from '../components/TransactionSheet';
import { TripCostSheet } from '../components/TripCostSheet';
import { TripPlanCard } from '../components/TripPlanCard';
import { YieldCard } from '../components/YieldCard';
import { formatPercent, formatShortMonth } from '../format';
import { goalLabels, goalNameOf } from '../goalLabels';
import { messageOf } from '../id';
import { navigate } from '../router';
import {
  activeAssetPlan,
  activeGoal,
  appData,
  deleteGoal,
  fundOf,
  type FundDestination,
  renameGoal,
  setMainGoal,
  mainGoal,
  formatDisplay,
  formatTotals,
  confirmGoalPlan,
  goalOverview,
  goalPlanConfirmed,
  goalType,
  today,
  totalsToDisplay,
  tripOverview,
} from '../state/store';

// A tela de uma meta (a aberta na aba Metas): o topo é igual para qualquer tipo e o plano muda com
// o tipo. No fim, o que vale para a meta em si: principal, nome e excluir.
export function GoalPage() {
  const goal = activeGoal.value;
  if (!goal) {
    return null;
  }
  return (
    <>
      <GoalHero goal={goal} />
      <GoalPlanner />
      <YieldCard goal={goal} />
      {goal.type === 'trip' ? <TripSections /> : <AssetSections type={goal.type} />}
      <GoalSettingsCard goal={goal} />
    </>
  );
}

function GoalHero({ goal }: { goal: Goal }) {
  const labels = goalLabels[goal.type];
  const { total, fund, status } = goalOverview.value;
  const [sheet, setSheet] = useState<'saving' | 'withdrawal' | null>(null);
  const hasFund = Object.values(fund).some((cents) => (cents ?? 0) > 0);
  const hasGoal = status ? status.goal.cents > 0 : !isZeroTotals(total);
  const reached = !!status && hasGoal && status.missing.cents === 0;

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
        <div class="hero-actions">
          <button type="button" class="button button-light" onClick={() => setSheet('saving')}>
            <Icon name="saving" size={20} />
            Guardar
          </button>
          {/* Resgatar só quando há dinheiro na caixinha */}
          {hasFund && (
            <button
              type="button"
              class="button button-ghost-light"
              onClick={() => setSheet('withdrawal')}
            >
              <Icon name="withdraw" size={20} />
              Resgatar
            </button>
          )}
        </div>
      </section>
      {sheet && (
        <TransactionSheet
          defaultKind={sheet}
          defaultGoalId={goal.id}
          defaultDate={today()}
          onClose={() => setSheet(null)}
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
  const [planAtEnd, setPlanAtEnd] = useState(() => goalPlanConfirmed());
  const closeAndConfirmPlan = () => {
    confirmGoalPlan();
    setPlanAtEnd(true);
  };

  return {
    planAtEnd,
    planCardProps: {
      startCollapsed: planAtEnd,
      confirmLabel: goalPlanConfirmed() ? undefined : CONFIRM_PLAN_LABEL,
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
  const { planAtEnd, planCardProps } = useGoalPlanCard();
  const plan = activeAssetPlan.value;
  if (!plan) {
    return null;
  }
  const goal = assetGoal(plan);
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

// O que vale para a meta em si: marcar como principal, mudar o nome (meta livre) e excluir
function GoalSettingsCard({ goal }: { goal: Goal }) {
  const [sheet, setSheet] = useState<'rename' | 'delete' | null>(null);
  const isMain = mainGoal.value?.id === goal.id;
  const manyGoals = appData.value.goals.length > 1;

  return (
    <>
      <section class="card list-card rise" aria-label="Esta meta">
        <div class="card-head card-head-padded">
          <h2 class="card-title">Esta meta</h2>
        </div>
        {manyGoals && (
          <button
            type="button"
            class="row"
            aria-pressed={isMain}
            onClick={() => setMainGoal(goal.id)}
          >
            <span class="row-icon" data-kind="saving">
              <Icon name={isMain ? 'star-filled' : 'star'} size={20} />
            </span>
            <span class="row-main">
              <span class="row-title">{isMain ? 'É a meta principal' : 'Tornar principal'}</span>
              <span class="row-sub">A principal fica em destaque no Resumo.</span>
            </span>
          </button>
        )}
        {goal.type === 'other' && (
          <button type="button" class="row" onClick={() => setSheet('rename')}>
            <span class="row-icon" data-kind="saving">
              <Icon name="flag" size={20} />
            </span>
            <span class="row-main">
              <span class="row-title">Nome</span>
              <span class="row-sub">{goal.name}</span>
            </span>
            <Icon name="chevron-right" size={20} />
          </button>
        )}
        <button type="button" class="row" onClick={() => setSheet('delete')}>
          <span class="row-icon" data-kind="expense">
            <Icon name="trash" size={20} />
          </span>
          <span class="row-main">
            <span class="row-title">Excluir meta</span>
            <span class="row-sub">O plano é apagado; o dinheiro da caixinha, não.</span>
          </span>
        </button>
      </section>
      {sheet === 'rename' && <RenameGoalSheet goal={goal} onClose={() => setSheet(null)} />}
      {sheet === 'delete' && <DeleteGoalSheet goal={goal} onClose={() => setSheet(null)} />}
    </>
  );
}

function RenameGoalSheet({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const [name, setName] = useState(goal.type === 'other' ? (goal.name ?? '') : '');
  const [error, setError] = useState<string>();

  return (
    <BottomSheet title="Nome da meta" onClose={onClose}>
      <form
        class="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          try {
            renameGoal(goal.id, name);
            onClose();
          } catch (failure) {
            setError(messageOf(failure));
          }
        }}
      >
        <div class="field">
          <label class="field-label" for="goal-rename">
            Nome
          </label>
          <input
            id="goal-rename"
            class="input"
            maxLength={MAX_GOAL_NAME_LENGTH}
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
          Salvar
        </button>
      </form>
    </BottomSheet>
  );
}

const BALANCE = 'balance';

// Excluir pede para onde vai o dinheiro da caixinha: outra meta ou de volta para o saldo do mês
function DeleteGoalSheet({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const fund = fundOf(goal.id);
  const hasFund = Object.values(fund).some((cents) => (cents ?? 0) > 0);
  const destinationName = appData.value.trip.destination;
  const others = appData.value.goals.filter((item) => item.id !== goal.id);
  const [target, setTarget] = useState<string>(BALANCE);

  const confirm = () => {
    const destination: FundDestination | undefined = !hasFund
      ? undefined
      : target === BALANCE
        ? { kind: 'balance', date: today() }
        : { kind: 'goal', goalId: target };
    deleteGoal(goal.id, destination);
    onClose();
    navigate('goals');
  };

  return (
    <BottomSheet title={`Excluir ${goalNameOf(goal, destinationName)}?`} onClose={onClose}>
      <div class="form">
        <p class="setting-sub">O plano desta meta é apagado e não dá para desfazer.</p>
        {hasFund && (
          <fieldset class="field fund-destination">
            <legend class="field-label">
              Na caixinha: <span class="num">{formatTotals(fund)}</span>. Para onde vai?
            </legend>
            <label class="check">
              <input
                type="radio"
                name="fund-destination"
                checked={target === BALANCE}
                onChange={() => setTarget(BALANCE)}
              />
              <span>
                Saldo do mês
                <small>Volta como resgate, hoje.</small>
              </span>
            </label>
            {others.map((other) => (
              <label key={other.id} class="check">
                <input
                  type="radio"
                  name="fund-destination"
                  checked={target === other.id}
                  onChange={() => setTarget(other.id)}
                />
                <span>
                  {goalNameOf(other, destinationName)}
                  <small>Passa para a caixinha dessa meta.</small>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <button type="button" class="button button-danger" onClick={confirm}>
          Excluir meta
        </button>
      </div>
    </BottomSheet>
  );
}
