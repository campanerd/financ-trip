import {
  annualPercent,
  format,
  type Goal,
  type GoalYield,
  isZeroTotals,
  projectBalance,
  yearMonthOf,
  zero,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { formatPercent, formatShortMonth } from '../format';
import {
  activeBalance,
  activeGrowth,
  cdiHistory,
  cdiState,
  formatTotals,
  goalDeadline,
  savingAverage,
  today,
} from '../state/store';
import { AdjustBalanceSheet } from './AdjustBalanceSheet';
import { YieldSheet } from './YieldSheet';

// "100% do CDI (13,65% ao ano)" ou "12% ao ano"
function describeYield(goalYield: GoalYield): string {
  if (goalYield.kind === 'annual') {
    return `${formatPercent(goalYield.percent)} ao ano`;
  }
  const perYear = annualPercent(goalYield, cdiHistory.value);
  const today = perYear === undefined ? '' : ` (hoje, ${formatPercent(perYear)} ao ano)`;
  return `${formatPercent(goalYield.percent)} do CDI${today}`;
}

// Cartão do rendimento da meta: o que foi colocado, o que rendeu e quanto deve ter no prazo
export function YieldCard({ goal }: { goal: Goal }) {
  const [sheet, setSheet] = useState<'yield' | 'adjust' | null>(null);
  const { saved, withdrawn, earned, balance } = activeBalance.value;
  const active = !!goal.yield || !!goal.settled;
  const waitingCdi = goal.yield?.kind === 'cdi' && !cdiHistory.value;

  return (
    <>
      <section class="card rise" aria-label="Rendimento">
        <div class="card-head">
          <h2 class="card-title">Rendimento</h2>
          <button type="button" class="chip-button" onClick={() => setSheet('yield')}>
            {goal.yield ? 'Mudar taxa' : 'Informar taxa'}
          </button>
        </div>
        {!active ? (
          <p class="card-note">
            O dinheiro desta caixinha rende no banco? Informe a taxa e a meta passa a contar os
            juros.
          </p>
        ) : (
          <>
            <p class="card-note yield-rate">
              {goal.yield ? describeYield(goal.yield) : 'Sem taxa: o saldo só muda ao guardar.'}
            </p>
            {waitingCdi && (
              <p class="notice">
                {cdiState.value.loading
                  ? 'Buscando o CDI…'
                  : 'Ainda não deu para buscar o CDI. O rendimento aparece quando houver internet.'}
              </p>
            )}
            <dl class="breakdown">
              <div>
                <dt>Colocado</dt>
                <dd class="num">{formatTotals(saved)}</dd>
              </div>
              {!isZeroTotals(withdrawn) && (
                <div>
                  <dt>Resgatado</dt>
                  <dd class="num">− {formatTotals(withdrawn)}</dd>
                </div>
              )}
              <div>
                <dt>Rendeu</dt>
                <dd class="num">{formatTotals(earned)}</dd>
              </div>
              <div class="breakdown-total">
                <dt>Na caixinha</dt>
                <dd class="num">{formatTotals(balance)}</dd>
              </div>
            </dl>
            <DeadlineForecast />
            <button
              type="button"
              class="button button-secondary yield-adjust"
              onClick={() => setSheet('adjust')}
            >
              Ajustar saldo
            </button>
            <p class="field-hint">Estimativa em valor bruto, sem descontar o imposto de renda.</p>
          </>
        )}
      </section>
      {sheet === 'yield' && <YieldSheet goal={goal} onClose={() => setSheet(null)} />}
      {sheet === 'adjust' && <AdjustBalanceSheet goal={goal} onClose={() => setSheet(null)} />}
    </>
  );
}

// Quanto a caixinha deve ter no prazo: só rendendo e, com a média de quem já guarda, guardando também
function DeadlineForecast() {
  const growth = activeGrowth.value;
  const deadline = goalDeadline.value;
  const month = yearMonthOf(today());
  if (!growth || growth.monthly <= 1 || !deadline || deadline <= month) {
    return null;
  }
  const average = savingAverage.value;
  return (
    <p class="card-note yield-forecast">
      Em <strong>{formatShortMonth(deadline)}</strong>, deve ter{' '}
      <strong class="num">
        {format(projectBalance(growth, zero(growth.saved.currency), month, deadline))}
      </strong>{' '}
      sem guardar mais nada
      {average && average.cents > 0 && (
        <>
          , ou{' '}
          <strong class="num">{format(projectBalance(growth, average, month, deadline))}</strong>{' '}
          guardando {format(average)} por mês, a sua média
        </>
      )}
      .
    </p>
  );
}
