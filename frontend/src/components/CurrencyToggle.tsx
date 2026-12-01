import { type Currency, withDisplayCurrency } from '@financ-trip/backend';
import { displayCurrency, updateData } from '../state/store';

const options: { value: Currency; label: string; name: string }[] = [
  { value: 'BRL', label: 'R$', name: 'Reais' },
  { value: 'EUR', label: '€', name: 'Euros' },
];

// Botão € / R$: troca a moeda em que o app inteiro é mostrado
export function CurrencyToggle() {
  const current = displayCurrency.value;

  return (
    <div class="segmented" role="radiogroup" aria-label="Moeda de exibição">
      <span class="segmented-thumb" data-position={current} aria-hidden="true" />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          class="segmented-option"
          aria-checked={option.value === current}
          aria-label={option.name}
          onClick={() =>
            updateData((data) => ({
              ...data,
              settings: withDisplayCurrency(data.settings, option.value),
            }))
          }
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
