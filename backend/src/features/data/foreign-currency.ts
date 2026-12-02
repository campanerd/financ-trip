import { DomainError } from '../../shared/domain-error';
import type { ForeignCurrency, Money } from '../../shared/money';
import { isRecord } from '../../shared/parse';
import type { ExchangeRate } from '../rates/exchange-rate';
import { withForeignCurrency } from '../settings/settings';
import type { AppData } from './app-data';

// Como ficam os valores já digitados na moeda antiga quando a moeda do destino muda:
// convertidos pela cotação de hoje (de uma moeda para a outra, passando pelo real),
// ou com os mesmos números na moeda nova.
export type CurrencySwitch =
  | { readonly kind: 'keep' }
  | { readonly kind: 'convert'; readonly from: ExchangeRate; readonly to: ExchangeRate };

function isMoney(value: unknown): value is Money {
  return (
    isRecord(value) &&
    typeof value.cents === 'number' &&
    typeof value.currency === 'string' &&
    Object.keys(value).length === 2
  );
}

// Passa por todo o AppData (lançamentos, previstas, fixos, planos, reservas...) trocando cada valor.
// Percorrer tudo garante que nenhum campo com dinheiro fica de fora, inclusive os que vierem depois.
function mapMoney<T>(value: T, change: (money: Money) => Money): T {
  if (isMoney(value)) {
    return change(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => mapMoney(item, change)) as T;
  }
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, mapMoney(item, change)]),
    ) as T;
  }
  return value;
}

// Quantos valores estão na moeda de fora atual: zero quer dizer que a troca não muda nada
export function countForeignValues(data: AppData): number {
  let count = 0;
  mapMoney(data, (money) => {
    if (money.currency === data.settings.foreignCurrency) {
      count++;
    }
    return money;
  });
  return count;
}

// 1 unidade da moeda antiga vale quantas da nova, pela cotação de hoje
export function crossRate(from: ExchangeRate, to: ExchangeRate): number {
  return from.toBrl / to.toBrl;
}

export function switchForeignCurrency(
  data: AppData,
  next: ForeignCurrency,
  how: CurrencySwitch,
): AppData {
  const current = data.settings.foreignCurrency;
  if (next === current) {
    return data;
  }
  if (how.kind === 'convert' && (how.from.currency !== current || how.to.currency !== next)) {
    throw new DomainError('A cotação usada na conversão não é das moedas trocadas.');
  }
  const factor = how.kind === 'convert' ? crossRate(how.from, how.to) : 1;
  const moved = mapMoney(data, (money) =>
    money.currency === current
      ? { cents: Math.round(money.cents * factor), currency: next }
      : money,
  );
  return { ...moved, settings: withForeignCurrency(moved.settings, next) };
}
