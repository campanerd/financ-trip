import { createGoalYield, type Goal, type GoalYield } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { messageOf } from '../id';
import { saveGoalYield } from '../state/store';
import { BottomSheet } from './BottomSheet';
import { type Choice, ChoiceRow } from './ChoiceRow';

type Kind = GoalYield['kind'] | 'none';
type Since = 'today' | 'start';

const kinds: Choice<Kind>[] = [
  { value: 'cdi', label: '% do CDI' },
  { value: 'annual', label: '% ao ano' },
  { value: 'none', label: 'Não rende' },
];

const sinceOptions: Choice<Since>[] = [
  { value: 'today', label: 'De hoje em diante' },
  { value: 'start', label: 'Desde o começo' },
];

// Informar ou mudar quanto rende a caixinha de uma meta
export function YieldSheet({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const current = goal.yield;
  // Só pergunta quando há um rendimento a preservar; a primeira taxa vale para tudo que foi guardado
  const asksSince = !!current || !!goal.settled;
  const [kind, setKind] = useState<Kind>(current?.kind ?? 'cdi');
  const [percent, setPercent] = useState(String(current?.percent ?? 100).replace('.', ','));
  const [since, setSince] = useState<Since>('today');
  const [error, setError] = useState<string>();

  const changeKind = (next: Kind) => {
    // O número de um tipo não serve para o outro: 100% do CDI não é 100% ao ano
    if (next !== kind && next !== 'none') {
      setPercent(
        next === current?.kind
          ? String(current.percent).replace('.', ',')
          : next === 'cdi'
            ? '100'
            : '',
      );
    }
    setKind(next);
  };

  const submit = (event: Event) => {
    event.preventDefault();
    try {
      const next =
        kind === 'none' ? undefined : createGoalYield(kind, Number(percent.replace(',', '.')));
      saveGoalYield(goal.id, next, asksSince ? since : 'start');
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <BottomSheet title="Rendimento da caixinha" onClose={onClose}>
      <form class="form" onSubmit={submit} noValidate>
        <ChoiceRow label="Como rende" options={kinds} value={kind} onChange={changeKind} />
        {kind !== 'none' && (
          <div class="field">
            <label class="field-label" for="yield-percent">
              {kind === 'cdi' ? 'Percentual do CDI' : 'Taxa ao ano'}
            </label>
            <div class="inline-form">
              <input
                id="yield-percent"
                class="input"
                inputMode="decimal"
                autocomplete="off"
                placeholder={kind === 'cdi' ? '100' : '12'}
                value={percent}
                onInput={(event) => setPercent(event.currentTarget.value)}
              />
              <span class="inline-suffix">{kind === 'cdi' ? '% do CDI' : '% ao ano'}</span>
            </div>
            {kind === 'cdi' && (
              <p class="field-hint">O CDI vem do Banco Central e se atualiza sozinho.</p>
            )}
          </div>
        )}
        {asksSince ? (
          <div class="field">
            <span class="field-label">Vale a partir de quando?</span>
            <ChoiceRow
              label="Vale a partir de quando"
              options={sinceOptions}
              value={since}
              onChange={setSince}
            />
            <p class="field-hint">
              {since === 'today'
                ? 'O que já rendeu fica como está.'
                : 'Recalcula tudo desde o primeiro depósito e desfaz os ajustes de saldo.'}
            </p>
          </div>
        ) : (
          kind !== 'none' && (
            <p class="field-hint">
              Conta desde a data de cada valor guardado. Se o total não bater com o banco, use
              Ajustar saldo.
            </p>
          )
        )}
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
