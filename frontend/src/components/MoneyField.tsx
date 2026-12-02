import { type Currency, maskAmount, maskPastedAmount } from '@financ-trip/backend';
import { currencyInfo } from '../currencies';
import { foreignCurrency } from '../state/store';
import { type Choice, ChoiceRow } from './ChoiceRow';

type Props = {
  id: string;
  label?: string;
  amount: string;
  currency: Currency;
  onAmount: (value: string) => void;
  onCurrency: (currency: Currency) => void;
};

// Campo de valor grande, com teclado numérico do iPhone e a escolha da moeda ao lado.
// Funciona como em app de banco: só números, que preenchem a partir dos centavos.
export function MoneyField({ id, label = 'Valor', amount, currency, onAmount, onCurrency }: Props) {
  // O real e a moeda do destino
  const currencies: Choice<Currency>[] = (['BRL', foreignCurrency.value] as const).map((value) => ({
    value,
    label: currencyInfo[value].symbol,
  }));
  return (
    <div class="field">
      <label class="field-label" for={id}>
        {label}
      </label>
      <div class="amount-row">
        <input
          id={id}
          class="input amount-input num"
          inputMode="numeric"
          autocomplete="off"
          placeholder="0,00"
          value={amount}
          onInput={(event) => {
            const input = event.currentTarget;
            const pasted = (event as InputEvent).inputType === 'insertFromPaste';
            const masked = pasted ? maskPastedAmount(input.value) : maskAmount(input.value);
            // Reescreve o campo na hora: se o texto mascarado for igual ao anterior
            // (ex.: dígito além do limite), o Preact não redesenha e a letra sobraria na tela
            input.value = masked;
            onAmount(masked);
          }}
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
