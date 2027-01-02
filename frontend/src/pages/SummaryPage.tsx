import {
  availableBalance,
  format,
  money,
  summarizeMonth,
  type TransactionKind,
  type TripProgress,
  yearMonthOf,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { AnimatedMoney } from '../components/AnimatedMoney';
import { BackupReminder } from '../components/BackupReminder';
import { Icon, type IconName } from '../components/Icon';
import { NewYearCard } from '../components/NewYearCard';
import { PendingCard } from '../components/PendingCard';
import { ProgressRing } from '../components/ProgressRing';
import { RateCard } from '../components/RateCard';
import { TransactionSheet } from '../components/TransactionSheet';
import { TripStartNotice } from '../components/TripStartNotice';
import { goalLabels, goalNameOf, tripStageOf } from '../goalLabels';
import { navigate } from '../router';
import {
  appData,
  currentTripProgress,
  goalOverview,
  goalOverviews,
  goalType,
  mainGoal,
  ledger,
  today,
  totalsToDisplay,
  upcomingIncome,
} from '../state/store';
import { toneOf } from './MonthPage';

const quickActions: { kind: TransactionKind; label: string; icon: IconName }[] = [
  { kind: 'income', label: 'Entrada', icon: 'income' },
  { kind: 'expense', label: 'Saída', icon: 'expense' },
  { kind: 'saving', label: 'Guardar', icon: 'saving' },
];

// A tela de abertura: o que precisa de atenção, quanto falta para a meta e quanto há disponível
export function SummaryPage() {
  const data = appData.value;
  const month = yearMonthOf(today());
  const { status } = goalOverview.value;
  const labels = goalLabels[goalType.value];
  const balance = totalsToDisplay(availableBalance(ledger.value));
  const monthResult = totalsToDisplay(summarizeMonth(ledger.value, month).result);
  const upcoming = totalsToDisplay(upcomingIncome(data, month));
  const [sheet, setSheet] = useState<TransactionKind | null>(null);

  const hasGoal = !!status && status.goal.cents > 0;
  const reached = hasGoal && status.missing.cents === 0;
  // Com a viagem principal já começada, o cartão mostra em que mês dela a pessoa está
  const started = goalType.value === 'trip' ? currentTripProgress() : undefined;
  // "Falta X; com o que ainda vai receber, falta Y"
  const afterUpcoming =
    hasGoal &&
    !reached &&
    upcoming &&
    upcoming.cents > 0 &&
    upcoming.currency === status.missing.currency
      ? money(Math.max(0, status.missing.cents - upcoming.cents), status.missing.currency)
      : undefined;

  return (
    <>
      <TripStartNotice />
      <PendingCard />
      <BackupReminder />
      <NewYearCard />

      <button
        type="button"
        class="card summary-trip rise"
        aria-label={labels.open}
        onClick={() => navigate('goals', mainGoal.value?.id)}
      >
        <ProgressRing
          size={96}
          description={started && tripStageOf(started)}
          progress={started ? started.month / started.months : (status?.progress ?? 0)}
          label={
            started
              ? `${started.month}/${started.months}`
              : status
                ? `${Math.round(status.progress * 100)}%`
                : '—'
          }
        />
        <span class="summary-trip-text">
          {mainGoal.value && data.goals.length > 1 && (
            <span class="summary-trip-name">
              <Icon name="star-filled" size={13} />
              {goalNameOf(mainGoal.value, data.trip.destination)}
            </span>
          )}
          <span class="summary-trip-label">
            {started
              ? tripStageOf(started)
              : !hasGoal
                ? labels.setup
                : reached
                  ? 'Meta batida!'
                  : labels.missing}
          </span>
          {started && <span class="summary-trip-value">{startedTitle(started.stage)}</span>}
          {!started && hasGoal && (
            <AnimatedMoney
              class="summary-trip-value num"
              value={reached ? status.surplus : status.missing}
            />
          )}
          {!started && afterUpcoming && (
            <span class="summary-trip-sub">
              Guardando o que ainda vai receber: falta {format(afterUpcoming)}
            </span>
          )}
          {!started && !hasGoal && <span class="summary-trip-sub">{labels.setupHint}</span>}
        </span>
        <Icon name="chevron-right" size={22} />
      </button>

      <OtherGoals />

      <section class="card rise" aria-label="Saldo disponível">
        <h2 class="card-title">Saldo disponível</h2>
        <AnimatedMoney class={`balance-value num ${toneOf(balance)}`} value={balance} />
        <p class="card-note">
          {data.goals.length > 1
            ? 'Fora das caixinhas'
            : `Fora da ${goalLabels[goalType.value].fund.toLowerCase()}`}
          , somando todos os meses.
        </p>
        <div class="stats stats-two">
          <div class="stat">
            <span class="stat-label">Sobrou este mês</span>
            <span class={`stat-value num ${toneOf(monthResult)}`}>
              {monthResult ? format(monthResult) : '—'}
            </span>
          </div>
          <div class="stat">
            <span class="stat-label">Ainda vai entrar</span>
            <span class="stat-value num tone-positive">{upcoming ? format(upcoming) : '—'}</span>
          </div>
        </div>
      </section>

      <div class="quick-actions rise" role="group" aria-label="Lançar rápido">
        {quickActions.map((action) => (
          <button
            key={action.kind}
            type="button"
            class="quick-action"
            data-kind={action.kind}
            onClick={() => setSheet(action.kind)}
          >
            <span class="row-icon" data-kind={action.kind}>
              <Icon name={action.icon} size={20} />
            </span>
            {action.label}
          </button>
        ))}
      </div>

      <RateCard />
      <RateCard of="display" />

      {sheet && (
        <TransactionSheet
          defaultKind={sheet}
          defaultDate={today()}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  );
}

function startedTitle(stage: TripProgress['stage']): string {
  return stage === 'ongoing' ? 'Viagem em andamento' : 'Viagem no mês';
}

// As metas que não são a principal: uma linha para cada, com o quanto já foi juntado
function OtherGoals() {
  const mainId = mainGoal.value?.id;
  const others = goalOverviews.value.filter(({ goal }) => goal.id !== mainId);
  if (others.length === 0) {
    return null;
  }
  const destination = appData.value.trip.destination;
  const trip = currentTripProgress();
  return (
    <section class="card list-card rise" aria-label="Outras metas">
      {others.map(({ goal, status }) => {
        const started = goal.type === 'trip' ? trip : undefined;
        const hasGoal = !started && !!status && status.goal.cents > 0;
        const reached = hasGoal && status.missing.cents === 0;
        const percent = hasGoal ? Math.round(status.progress * 100) : undefined;
        return (
          <button
            key={goal.id}
            type="button"
            class="row goal-row"
            onClick={() => navigate('goals', goal.id)}
          >
            <span class="row-icon" data-kind="saving">
              <Icon name={goalLabels[goal.type].icon} size={20} />
            </span>
            <span class="row-main">
              <span class="row-title">{goalNameOf(goal, destination)}</span>
              <span class="row-sub">
                {started
                  ? tripStageOf(started)
                  : !hasGoal
                    ? 'Monte o plano'
                    : reached
                      ? 'Meta batida!'
                      : `Falta ${format(status.missing)}`}
              </span>
            </span>
            {percent !== undefined && <span class="row-amount num">{percent}%</span>}
          </button>
        );
      })}
    </section>
  );
}
