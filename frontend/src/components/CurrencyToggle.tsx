import { type Currency, withDisplayCurrency } from '@financ-trip/backend';
import { currencyInfo } from '../currencies';
import { displayCurrency, foreignCurrency, updateData } from '../state/store';

// Botão € / R$ (ou US$ / R$...): troca a moeda em que o app inteiro é mostrado
export function CurrencyToggle() {
  const current = displayCurrency.value;
  const options: Currency[] = ['BRL', foreignCurrency.value];

  return (
    <div class="segmented" role="radiogroup" aria-label="Moeda de exibição">
      <span
        class="segmented-thumb"
        data-position={current === 'BRL' ? 'start' : 'end'}
        aria-hidden="true"
      />
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          class="segmented-option"
          aria-checked={option === current}
          aria-label={currencyInfo[option].plural}
          onClick={() =>
            updateData((data) => ({
              ...data,
              settings: withDisplayCurrency(data.settings, option),
            }))
          }
        >
          {currencyInfo[option].symbol}
        </button>
      ))}
    </div>
  );
}
