import { countForeignValues, type ForeignCurrency, withDestination } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { currencyInfo, foreignCurrencies } from '../currencies';
import { messageOf } from '../id';
import { appData, changeForeignCurrency, editTripPlan, foreignCurrency } from '../state/store';

// Para onde vai e qual a moeda de lá. Trocar a moeda com valores já digitados pergunta
// se eles são convertidos pela cotação de hoje ou mantêm os números.
export function DestinationFields() {
  const plan = appData.value.trip;
  const current = foreignCurrency.value;
  const [destination, setDestination] = useState(plan.destination ?? '');
  const [pending, setPending] = useState<ForeignCurrency>();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();

  const saveDestination = (text: string) => {
    setDestination(text);
    try {
      editTripPlan((trip) => withDestination(trip, text));
      setError(undefined);
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const choose = (next: ForeignCurrency) => {
    setError(undefined);
    if (next === current) {
      setPending(undefined);
      return;
    }
    if (countForeignValues(appData.value) === 0) {
      void changeForeignCurrency(next, 'keep');
      setPending(undefined);
      return;
    }
    setPending(next);
  };

  const finish = async (mode: 'convert' | 'keep') => {
    if (!pending) {
      return;
    }
    setWorking(true);
    try {
      await changeForeignCurrency(pending, mode);
      setPending(undefined);
      setError(undefined);
    } catch (failure) {
      setError(
        mode === 'convert'
          ? 'Não deu para buscar a cotação agora. Tente de novo ou mantenha os números.'
          : messageOf(failure),
      );
    } finally {
      setWorking(false);
    }
  };

  const count = countForeignValues(appData.value);
  const from = currencyInfo[current];

  return (
    <>
      <div class="field setting-block">
        <label class="field-label" for="trip-destination">
          Destino (opcional)
        </label>
        <input
          id="trip-destination"
          class="input"
          maxLength={40}
          placeholder="Ex.: Bragança, Nova York, Londres"
          value={destination}
          onInput={(event) => saveDestination(event.currentTarget.value)}
        />
      </div>

      <div class="field setting-block">
        <span class="field-label">Moeda do destino</span>
        <div class="category-chips" role="group" aria-label="Moeda do destino">
          {foreignCurrencies.map((currency) => (
            <button
              key={currency}
              type="button"
              class="category-chip"
              aria-label={currencyInfo[currency].name}
              aria-pressed={currency === (pending ?? current)}
              disabled={working}
              onClick={() => choose(currency)}
            >
              {currencyInfo[currency].symbol}
            </button>
          ))}
        </div>
        {!pending && (
          <p class="field-hint">{from.name}: é a moeda dos valores de fora e da cotação no app.</p>
        )}
        {pending && (
          <div class="confirm-box confirm-box-soft" role="alert">
            <p>
              Você tem {count} {count === 1 ? 'valor' : 'valores'} em {from.symbol}. Como{' '}
              {count === 1 ? 'ele fica' : 'eles ficam'} em {currencyInfo[pending].symbol}?
            </p>
            <div class="button-stack">
              <button
                type="button"
                class="button button-primary"
                disabled={working}
                onClick={() => void finish('convert')}
              >
                {working ? 'Buscando a cotação…' : 'Converter pela cotação de hoje'}
              </button>
              <button
                type="button"
                class="button button-secondary"
                disabled={working}
                onClick={() => void finish('keep')}
              >
                Manter os números
              </button>
              <button
                type="button"
                class="button button-secondary"
                disabled={working}
                onClick={() => {
                  setPending(undefined);
                  setError(undefined);
                }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </>
  );
}
