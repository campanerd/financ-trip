import {
  amountToInput,
  assetGoal,
  type AssetGoalType,
  type Currency,
  defaultAssetPlan,
  money,
  parseAmount,
  withAssetDeadline,
  withAssetValue,
  withPayment,
  withReserve,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { goalLabels } from '../goalLabels';
import { messageOf } from '../id';
import { describeAssetPlan } from '../planSummary';
import { activeAssetPlan, inputCurrency, editAssetPlan, formatTotals } from '../state/store';
import { type Choice, ChoiceRow } from './ChoiceRow';
import { CollapsibleCard } from './CollapsibleCard';
import { MoneyField } from './MoneyField';
import type { PlanCardProps } from './PlanCardProps';
import { ReserveField } from './ReserveField';

type PaymentKind = 'full' | 'down';

const paymentKinds: Choice<PaymentKind>[] = [
  { value: 'full', label: 'À vista' },
  { value: 'down', label: 'Com entrada' },
];

// Plano de carro, imóvel ou outra meta: quanto custa, como vai ser pago e a reserva.
// Os custos extras ficam numa lista própria. Depois de confirmado, abre recolhido.
export function AssetPlanCard({ type, ...cardProps }: PlanCardProps & { type: AssetGoalType }) {
  const labels = goalLabels[type];
  const plan = activeAssetPlan.value ?? defaultAssetPlan;
  const [amount, setAmount] = useState(plan.value ? amountToInput(plan.value.cents) : '');
  const [currency, setCurrency] = useState<Currency>(plan.value?.currency ?? inputCurrency.value);
  // O modo de pagamento fica na tela mesmo antes de ter uma entrada válida para salvar
  const [kind, setKind] = useState<PaymentKind>(plan.payment.kind);
  const [percent, setPercent] = useState(
    plan.payment.kind === 'down' ? String(plan.payment.percent).replace('.', ',') : '20',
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

  // Campo vazio tira o valor do plano; a máscara garante que o resto é sempre um valor válido
  const saveValue = (text: string, from: Currency) =>
    attempt(() =>
      editAssetPlan((current) =>
        withAssetValue(current, text.trim() ? money(parseAmount(text), from) : undefined),
      ),
    );

  const savePercent = (text: string) =>
    attempt(() =>
      editAssetPlan((current) =>
        withPayment(current, { kind: 'down', percent: Number(text.replace(',', '.')) }),
      ),
    );

  const changeKind = (next: PaymentKind) => {
    setKind(next);
    if (next === 'full') {
      attempt(() => editAssetPlan((current) => withPayment(current, { kind: 'full' })));
    } else {
      savePercent(percent);
    }
  };

  const { assetCost } = assetGoal(plan);

  return (
    <CollapsibleCard
      label="Plano da meta"
      title="Plano"
      summary={describeAssetPlan(plan)}
      {...cardProps}
    >
      <MoneyField
        id="asset-value"
        label={labels.valueLabel}
        amount={amount}
        currency={currency}
        onAmount={(value) => {
          setAmount(value);
          saveValue(value, currency);
        }}
        onCurrency={(next) => {
          setCurrency(next);
          if (amount.trim()) {
            saveValue(amount, next);
          }
        }}
      />

      <div class="field setting-block">
        <span class="field-label">Como vai pagar</span>
        <ChoiceRow
          label="Forma de pagamento"
          options={paymentKinds}
          value={kind}
          onChange={changeKind}
        />
        {kind === 'down' && (
          <div class="inline-form">
            <input
              aria-label="Percentual da entrada"
              class="input"
              inputMode="decimal"
              value={percent}
              onInput={(event) => {
                setPercent(event.currentTarget.value);
                savePercent(event.currentTarget.value);
              }}
            />
            <span class="inline-suffix">% do valor</span>
          </div>
        )}
        {kind === 'down' && plan.value && !error && (
          <p class="field-hint">Entrada de {formatTotals(assetCost)} para juntar.</p>
        )}
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <div class="field setting-block">
        <label class="field-label" for="asset-deadline">
          Quero bater a meta até (opcional)
        </label>
        <input
          id="asset-deadline"
          class="input"
          type="month"
          value={plan.deadline ?? ''}
          onInput={(event) => {
            const value = event.currentTarget.value;
            attempt(() =>
              editAssetPlan((current) => withAssetDeadline(current, value || undefined)),
            );
          }}
        />
      </div>

      <ReserveField
        id="asset-reserve"
        base={
          plan.payment.kind === 'down'
            ? 'a entrada e os custos extras'
            : 'o valor e os custos extras'
        }
        reserve={plan.reserve}
        onChange={(reserve) => editAssetPlan((current) => withReserve(current, reserve))}
      />
    </CollapsibleCard>
  );
}
