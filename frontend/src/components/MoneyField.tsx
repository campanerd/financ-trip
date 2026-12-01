import type { Currency } from '@financ-trip/backend';
import { type Choice, ChoiceRow } from './ChoiceRow';

const currencies: Choice<Currency>[] = [
  { value: 'BRL', label: 'R$' },
  { value: 'EUR', label: '€' },
];

type Props = {
  id: string;
  label?: string;
  amount: string;
  currency: Currency;
  onAmount: (value: string) => void;
  onCurrency: (currency: Currency) => void;
};

// Campo de valor grande, com teclado numérico do iPhone e a escolha da moeda ao lado
export function MoneyField({ id, label = 'Valor', amount, currency, onAmount, onCurrency }: Props) {
  return (
    <div class="field">
      <label class="field-label" for={id}>
        {label}
      </label>
      <div class="amount-row">
        <input
          id={id}
          class="input amount-input num"
          inputMode="decimal"
          autocomplete="off"
          placeholder="0,00"
          value={amount}
          onInput={(event) => onAmount(event.currentTarget.value)}
        />
        <ChoiceRow
          compact
          label="Moeda do valor"
          options={currencies}
          value={currency}
          onChange={onCurrency}
        />
      </div>
    </div>
  );
}
