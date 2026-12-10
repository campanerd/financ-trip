import { effectiveRate } from '@financ-trip/backend';
import { currencyInfo } from '../currencies';
import { formatPercent, formatRate, relativeTime } from '../format';
import {
  appData,
  currentRate,
  extraCurrency,
  extraRateState,
  foreignCurrency,
  rateState,
  refreshExtraRate,
  refreshRate,
} from '../state/store';
import { Icon } from './Icon';

// Cartão da cotação: valor da moeda, de onde veio, quando foi buscado e o valor com a taxa.
// `destination` é a moeda do destino; `display`, a moeda em que o app está sendo mostrado, quando
// não é o real nem a do destino (só aparece nesse caso).
export function RateCard({ of = 'destination' }: { of?: 'destination' | 'display' }) {
  const state = of === 'destination' ? rateState : extraRateState;
  const currency = of === 'destination' ? foreignCurrency.value : extraCurrency.value;
  const refresh = of === 'destination' ? refreshRate : refreshExtraRate;
  const { loading, result, error } = state.value;
  if (!currency) {
    return null;
  }
  const rate =
    of === 'destination'
      ? currentRate.value
      : result?.rate.currency === currency
        ? result.rate
        : undefined;
  const info = currencyInfo[currency];
  const fee = appData.value.settings.feePercent;

  return (
    <section class="card rise" aria-busy={loading}>
      <div class="card-head">
        <h2 class="card-title">Cotação {info.of}</h2>
        <button
          type="button"
          class="icon-button"
          aria-label="Atualizar cotação"
          disabled={loading}
          onClick={() => refresh(true)}
        >
          <span class={loading ? 'spin' : undefined}>
            <Icon name="refresh" size={20} />
          </span>
        </button>
      </div>

      {rate ? (
        <>
          <p class="rate-value num">{formatRate(rate.toBrl)}</p>
          <p class="rate-meta muted">
            1 {info.symbol} · {rate.source} · {relativeTime(rate.fetchedAt, new Date())}
          </p>
          {fee > 0 && (
            <p class="rate-fee">
              Com a sua taxa de {formatPercent(fee)}:{' '}
              <strong class="num">{formatRate(effectiveRate(rate, fee))}</strong>
            </p>
          )}
          {result?.stale && (
            <p class="notice">Sem internet: mostrando a última cotação guardada.</p>
          )}
        </>
      ) : loading ? (
        <p class="muted">Buscando a cotação…</p>
      ) : (
        <p class="notice">{error ?? 'Ainda sem cotação. Toque em atualizar.'}</p>
      )}
    </section>
  );
}
