import {
  amountToInput,
  format,
  maskAmount,
  money,
  type Money,
  parseAmount,
  simulateTrip,
  type TripSimulation,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { appData, currentRates, displayCurrency, tripOverview } from '../state/store';

// Simulação: "e se eu tivesse X?". Mostra quantos meses da estadia o valor paga e quanto falta ou
// sobra para a meta inteira. Começa no que já foi guardado; o valor digitado fica só na tela.

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

function typedAmount(text: string): Money | undefined {
  try {
    return money(parseAmount(text), displayCurrency.value);
  } catch {
    return undefined;
  }
}

function coverage(simulation: TripSimulation) {
  const { months, coveredMonths, partialMonth, oneOffsCovered } = simulation;
  if (!oneOffsCovered) {
    return 'Ainda não cobre nem os gastos únicos (passagem, seguro e afins).';
  }
  if (coveredMonths === months) {
    return (
      <>
        Cobre {months === 1 ? 'o' : 'os'} <strong>{plural(months, 'mês', 'meses')}</strong> da
        estadia.
      </>
    );
  }
  const next = coveredMonths + 1;
  if (coveredMonths === 0) {
    return partialMonth > 0
      ? 'Paga os gastos únicos e só parte do 1º mês.'
      : 'Paga os gastos únicos, mas nenhum mês da estadia.';
  }
  return (
    <>
      Cobre{' '}
      <strong>
        {coveredMonths} de {plural(months, 'mês', 'meses')}
      </strong>{' '}
      da estadia
      {partialMonth > 0 ? `, e parte do ${next}º` : ''}.
    </>
  );
}

function balance(simulation: TripSimulation) {
  if (simulation.missing.cents > 0) {
    return (
      <>
        Faltam <strong class="num">{format(simulation.missing)}</strong> para a meta inteira.
      </>
    );
  }
  if (simulation.surplus.cents > 0) {
    return (
      <>
        Sobram <strong class="num">{format(simulation.surplus)}</strong> depois da meta inteira.
      </>
    );
  }
  return 'Dá exatamente a meta inteira.';
}

export function TripSimulationCard() {
  const [typed, setTyped] = useState('');
  const { status } = tripOverview.value;

  // Sem cotação ou sem nada no plano, não há o que simular
  if (!status || status.goal.cents === 0) {
    return null;
  }

  const saved = status.saved;
  const amount = typed === '' ? saved : typedAmount(typed);
  const simulation = amount
    ? simulateTrip(
        appData.value.trip,
        amount,
        currentRates.value,
        appData.value.settings.feePercent,
      )
    : undefined;

  return (
    <section class="card rise" aria-label="Simulação">
      <h2 class="card-title">Simulação</h2>
      <div class="field">
        <label class="field-label" for="simulation-amount">
          Se eu tivesse
        </label>
        <input
          id="simulation-amount"
          class="input amount-input num"
          inputMode="numeric"
          autocomplete="off"
          placeholder={amountToInput(saved.cents)}
          value={typed}
          onInput={(event) => {
            const input = event.currentTarget;
            input.value = maskAmount(input.value);
            setTyped(input.value);
          }}
        />
        {typed === '' ? (
          <p class="field-hint">É o que você já guardou. Digite outro valor para simular.</p>
        ) : (
          <div class="field-hint-row">
            <p class="field-hint">Você já guardou {format(saved)}.</p>
            <button
              type="button"
              class="chip-button hint-button"
              aria-label="Voltar para o que você guardou"
              onClick={() => setTyped('')}
            >
              Voltar
            </button>
          </div>
        )}
      </div>
      {simulation && (
        <div class="card-note simulation-result">
          <p>{coverage(simulation)}</p>
          <p>{balance(simulation)}</p>
        </div>
      )}
    </section>
  );
}
