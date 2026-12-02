import {
  amountToInput,
  type Currency,
  money,
  parseAmount,
  type Reserve,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { formatPercent } from '../format';
import { messageOf } from '../id';
import { displayCurrency } from '../state/store';
import { type Choice, ChoiceRow } from './ChoiceRow';
import { MoneyField } from './MoneyField';

type ReserveKind = Reserve['kind'];

const reserveKinds: Choice<ReserveKind>[] = [
  { value: 'none', label: 'Nenhuma' },
  { value: 'percent', label: '%' },
  { value: 'fixed', label: 'Valor' },
];

type Props = {
  reserve: Reserve;
  // Chamado a cada mudança válida; pode lançar um erro de domínio, que aparece sob o campo
  onChange: (reserve: Reserve) => void;
  // Prefixo dos ids, para a tela da viagem e a do bem não se misturarem
  id: string;
  // Sobre o que o percentual incide: "os gastos mensais e únicos", "o valor e os custos extras"...
  base: string;
};

// Reserva de emergência (nenhuma, percentual ou valor fixo), igual para viagem e para bens.
// Cada mudança salva na hora.
export function ReserveField({ reserve, onChange, id, base }: Props) {
  // O tipo escolhido fica na tela mesmo antes de ter um valor válido para salvar
  const [kind, setKind] = useState<ReserveKind>(reserve.kind);
  const [percent, setPercent] = useState(
    reserve.kind === 'percent' ? String(reserve.percent).replace('.', ',') : '10',
  );
  const [fixedAmount, setFixedAmount] = useState(
    reserve.kind === 'fixed' ? amountToInput(reserve.amount.cents) : '',
  );
  const [fixedCurrency, setFixedCurrency] = useState<Currency>(
    reserve.kind === 'fixed' ? reserve.amount.currency : displayCurrency.value,
  );
  const [error, setError] = useState<string>();

  const attempt = (action: () => void) => {
    try {
      action();
      setError(undefined);
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const savePercent = (text: string) =>
    attempt(() => onChange({ kind: 'percent', percent: Number(text.replace(',', '.')) }));

  const saveFixed = (text: string, currency: Currency) =>
    attempt(() => onChange({ kind: 'fixed', amount: money(parseAmount(text), currency) }));

  const changeKind = (next: ReserveKind) => {
    setKind(next);
    if (next === 'none') {
      attempt(() => onChange({ kind: 'none' }));
    } else if (next === 'percent') {
      savePercent(percent);
    } else if (fixedAmount.trim()) {
      saveFixed(fixedAmount, fixedCurrency);
    } else {
      setError(undefined);
    }
  };

  return (
    <div class="field setting-block">
      <span class="field-label">Reserva de emergência</span>
      <ChoiceRow
        label="Tipo de reserva"
        options={reserveKinds}
        value={kind}
        onChange={changeKind}
      />
      {kind === 'percent' && (
        <div class="inline-form">
          <input
            aria-label="Percentual da reserva"
            class="input"
            inputMode="decimal"
            value={percent}
            onInput={(event) => {
              setPercent(event.currentTarget.value);
              savePercent(event.currentTarget.value);
            }}
          />
          <span class="inline-suffix">% do total</span>
        </div>
      )}
      {kind === 'fixed' && (
        <MoneyField
          id={id}
          label="Valor da reserva"
          amount={fixedAmount}
          currency={fixedCurrency}
          onAmount={(value) => {
            setFixedAmount(value);
            saveFixed(value, fixedCurrency);
          }}
          onCurrency={(currency) => {
            setFixedCurrency(currency);
            if (fixedAmount.trim()) {
              saveFixed(fixedAmount, currency);
            }
          }}
        />
      )}
      {kind === 'percent' && reserve.kind === 'percent' && !error && (
        <p class="field-hint">
          {formatPercent(reserve.percent)} a mais sobre {base}.
        </p>
      )}
      {error && (
        <p class="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
