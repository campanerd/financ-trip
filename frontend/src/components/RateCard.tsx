import { effectiveRate } from '@financ-trip/backend';
import { currencyInfo } from '../currencies';
import { formatPercent, formatRate, relativeTime } from '../format';
import { appData, currentRate, foreignCurrency, rateState, refreshRate } from '../state/store';
import { Icon } from './Icon';

// Cartão da cotação: valor da moeda do destino, de onde veio, quando foi buscado e o valor com a taxa
export function RateCard() {
  const { loading, result, error } = rateState.value;
  const rate = currentRate.value;
  const info = currencyInfo[foreignCurrency.value];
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
          onClick={() => refreshRate(true)}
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
