import {
  amountToInput,
  format,
  maskAmount,
  money,
  type Money,
  parseAmount,
  projectGoal,
  type Projection,
  type YearMonth,
  yearMonthOf,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { formatShortMonth } from '../format';
import {
  activeGrowth,
  displayCurrency,
  goalDeadline,
  goalOverview,
  savingAverage,
  today,
} from '../state/store';

// Projeção: guardando um valor por mês (a média dos meses ou o que a pessoa digitar para simular),
// em que mês a meta é batida. O valor digitado fica só na tela: ao reabrir, volta para a média.

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

function typedAmount(text: string): Money | undefined {
  try {
    return money(parseAmount(text), displayCurrency.value);
  } catch {
    return undefined;
  }
}

function outcome(projection: Projection, perMonth: Money, deadline: YearMonth | undefined) {
  if (projection.kind === 'stalled') {
    return 'Guardando nada por mês, a meta nunca é batida.';
  }
  if (projection.kind === 'too-far') {
    return `Guardando ${format(perMonth)} por mês, a meta levaria mais de 50 anos.`;
  }
  if (projection.kind === 'reached') {
    return undefined;
  }
  const { months, month, monthsBeforeDeadline: margin } = projection;
  return (
    <>
      Guardando <strong class="num">{format(perMonth)}</strong> por mês, a meta bate em{' '}
      <strong>{formatShortMonth(month)}</strong> ({plural(months, 'mês', 'meses')}).
      {margin !== undefined && deadline && (
        <>
          {' '}
          {margin > 0
            ? `${plural(margin, 'mês', 'meses')} antes do prazo`
            : margin === 0
              ? 'No mês do prazo'
              : `${plural(-margin, 'mês', 'meses')} depois do prazo`}{' '}
          ({formatShortMonth(deadline)}).
        </>
      )}
    </>
  );
}

export function GoalProjection() {
  const [typed, setTyped] = useState('');
  const { status } = goalOverview.value;
  const average = savingAverage.value;
  const deadline = goalDeadline.value;

  // Sem meta, sem cotação ou com a meta já batida, não há o que projetar
  if (!status || status.goal.cents === 0 || status.missing.cents === 0) {
    return null;
  }

  const perMonth = typed === '' ? average : typedAmount(typed);
  const projection = perMonth
    ? projectGoal(status.missing, perMonth, yearMonthOf(today()), deadline, activeGrowth.value)
    : undefined;

  return (
    <>
      <div class="field">
        <label class="field-label" for="projection-amount">
          Guardando por mês
        </label>
        <input
          id="projection-amount"
          class="input amount-input num"
          inputMode="numeric"
          autocomplete="off"
          placeholder={average ? amountToInput(average.cents) : '0,00'}
          value={typed}
          onInput={(event) => {
            const input = event.currentTarget;
            input.value = maskAmount(input.value);
            setTyped(input.value);
          }}
        />
        {!average && (
          <p class="field-hint">
            Você ainda não guardou nenhum mês, então não há média. Digite um valor para simular.
          </p>
        )}
        {average && typed === '' && (
          <p class="field-hint">É a média dos seus meses. Digite outro valor para simular.</p>
        )}
        {average && typed !== '' && (
          <div class="field-hint-row">
            <p class="field-hint">Média dos seus meses: {format(average)}.</p>
            <button
              type="button"
              class="chip-button hint-button"
              aria-label="Voltar para a média"
              onClick={() => setTyped('')}
            >
              Voltar
            </button>
          </div>
        )}
      </div>
      {perMonth && projection && (
        <p class="card-note projection-result">
          {outcome(projection, perMonth, deadline)}
          {(activeGrowth.value?.monthly ?? 1) > 1 && ' Contando o rendimento de hoje.'}
        </p>
      )}
    </>
  );
}
