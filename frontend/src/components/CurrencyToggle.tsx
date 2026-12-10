import { type Currency, withDisplayCurrency } from '@financ-trip/backend';
import { createPortal } from 'preact/compat';
import { useRef, useState } from 'preact/hooks';
import { currencyInfo, foreignCurrencies } from '../currencies';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { displayCurrency, foreignCurrency, updateData } from '../state/store';
import { Icon } from './Icon';

type Position = { top: number; right: number };

// Botão de moeda no topo: tocar abre, logo abaixo, a lista de todas as moedas, e a escolhida passa
// a ser a do app inteiro. Só muda a exibição: os valores continuam salvos como foram lançados.
export function CurrencyToggle() {
  const [position, setPosition] = useState<Position | undefined>(undefined);
  const button = useRef<HTMLButtonElement>(null);
  const current = displayCurrency.value;
  const close = () => setPosition(undefined);

  const toggle = () => {
    if (position) {
      close();
      return;
    }
    const box = button.current?.getBoundingClientRect();
    if (box) {
      setPosition({ top: box.bottom + 8, right: window.innerWidth - box.right });
    }
  };

  const choose = (currency: Currency) => {
    updateData((data) => ({ ...data, settings: withDisplayCurrency(data.settings, currency) }));
    close();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        class="currency-button"
        aria-haspopup="menu"
        aria-expanded={position !== undefined}
        aria-label={`Moeda de exibição: ${currencyInfo[current].plural}`}
        onClick={toggle}
      >
        {currencyInfo[current].symbol}
        <Icon name="chevron-down" size={16} />
      </button>
      {position && (
        <CurrencyMenu position={position} current={current} onChoose={choose} onClose={close} />
      )}
    </>
  );
}

type MenuProps = {
  position: Position;
  current: Currency;
  onChoose: (currency: Currency) => void;
  onClose: () => void;
};

// O cabeçalho corta o que passa dele, então a lista é desenhada direto no <body>, na altura do botão
function CurrencyMenu({ position, current, onChoose, onClose }: MenuProps) {
  useEscapeKey(onClose);
  const destination = foreignCurrency.value;
  // O real e a moeda do destino primeiro, que são as dos valores salvos
  const options: Currency[] = [
    'BRL',
    destination,
    ...foreignCurrencies.filter((currency) => currency !== destination),
  ];

  return createPortal(
    <>
      <div class="currency-backdrop" onClick={onClose} />
      <ul
        class="currency-menu"
        role="menu"
        aria-label="Moeda de exibição"
        style={{ top: `${position.top}px`, right: `${position.right}px` }}
      >
        {options.map((currency) => {
          const info = currencyInfo[currency];
          const checked = currency === current;
          return (
            <li key={currency} role="none">
              <button
                type="button"
                role="menuitemradio"
                class="currency-option"
                aria-checked={checked}
                aria-label={currency === destination ? `${info.plural}, do destino` : info.plural}
                onClick={() => onChoose(currency)}
              >
                <span class="currency-symbol num">{info.symbol}</span>
                <span class="currency-name">
                  {info.name}
                  {currency === destination && <span class="currency-tag">do destino</span>}
                </span>
                {checked && <Icon name="check" size={18} />}
              </button>
            </li>
          );
        })}
      </ul>
    </>,
    document.body,
  );
}
