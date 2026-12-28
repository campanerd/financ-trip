import { costForMonth } from '@financ-trip/backend';
import { formatShortMonth } from '../format';
import { tripStageOf } from '../goalLabels';
import { describeTripPlan } from '../planSummary';
import {
  appData,
  currentTripProgress,
  foreignCurrency,
  formatDisplay,
  formatTotals,
  tripOverview,
} from '../state/store';
import { ProgressRing } from './ProgressRing';
import { ScheduleCard } from './ScheduleCard';

const notes = {
  upcoming: 'Os gastos do plano já estão nas contas fixas da aba Mês.',
  ongoing: 'Acompanhe os gastos na aba Mês.',
  finished: 'Para planejar outra viagem, exclua esta meta e crie uma nova.',
};

// A viagem depois de levada para o mês: em que ponto está e o plano, só para leitura
export function StartedTrip() {
  const plan = appData.value.trip;
  const progress = currentTripProgress();
  const { goal } = tripOverview.value;
  if (!progress) {
    return null;
  }
  return (
    <>
      <section class="card trip-hero rise" aria-label="Viagem em andamento">
        <div class="trip-hero-top">
          <ProgressRing
            progress={progress.month / progress.months}
            label={`${progress.month}/${progress.months}`}
            description={tripStageOf(progress)}
            caption={progress.months === 1 ? 'mês' : 'meses'}
          />
          <div class="trip-hero-text">
            <p class="trip-hero-label">
              {progress.stage === 'ongoing' ? 'Viagem em andamento' : tripStageOf(progress)}
            </p>
            <p class="trip-hero-value">
              {progress.stage === 'ongoing'
                ? tripStageOf(progress)
                : plan.departureMonth && formatShortMonth(plan.departureMonth)}
            </p>
            <p class="trip-hero-sub">{notes[progress.stage]}</p>
          </div>
        </div>
      </section>

      <section class="card rise" aria-label="Plano da viagem">
        <h2 class="card-title">Plano</h2>
        <p class="collapsible-summary">{describeTripPlan(plan, foreignCurrency.value)}</p>
        <dl class="breakdown started-plan">
          {plan.monthlyCosts.map((cost) => (
            <div key={cost.id}>
              <dt>{cost.name}</dt>
              <dd class="num">
                {formatDisplay(costForMonth(cost, cost.startMonth) ?? cost.versions[0].amount)} por
                mês
              </dd>
            </div>
          ))}
          {plan.oneOffCosts.map((cost) => (
            <div key={cost.id}>
              <dt>{cost.name}</dt>
              <dd class="num">{formatDisplay(cost.amount)}</dd>
            </div>
          ))}
          <div class="breakdown-total">
            <dt>Meta</dt>
            <dd class="num">{formatTotals(goal.total)}</dd>
          </div>
        </dl>
      </section>

      {plan.monthlyCosts.length > 0 && <ScheduleCard />}
    </>
  );
}
