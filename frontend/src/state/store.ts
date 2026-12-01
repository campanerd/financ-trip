import {
  type AppData,
  convert,
  type Currency,
  format,
  type Money,
  type RateResult,
} from '@financ-trip/backend';
import { computed, signal } from '@preact/signals';
import { rateCache, rateService, repository } from './services';

// Estado do app em signals: quem lê `.value` numa tela é redesenhado quando o valor muda

export const appData = signal<AppData>(repository.load());

// Toda mudança passa por aqui: aplica a função, atualiza a tela e grava no celular
export function updateData(change: (data: AppData) => AppData): void {
  const next = change(appData.value);
  appData.value = next;
  repository.save(next);
}

export type RateState = {
  readonly loading: boolean;
  readonly result?: RateResult;
  readonly error?: string;
};

// Começa com a última cotação guardada, para o app abrir com números mesmo sem internet
const cached = rateCache.load();
export const rateState = signal<RateState>({
  loading: false,
  result: cached ? { rate: cached, stale: false } : undefined,
});

export async function refreshRate(force = false): Promise<void> {
  if (rateState.value.loading) {
    return;
  }
  const previous = rateState.value.result;
  rateState.value = { loading: true, result: previous };
  try {
    rateState.value = { loading: false, result: await rateService.getRate({ force }) };
  } catch (error) {
    rateState.value = {
      loading: false,
      result: previous,
      error: error instanceof Error ? error.message : 'Não foi possível buscar a cotação.',
    };
  }
}

export const displayCurrency = computed<Currency>(() => appData.value.settings.displayCurrency);

// Converte para a moeda escolhida no botão € / R$. Sem cotação, só dá para mostrar
// o que já está na mesma moeda; o resto fica indefinido (a tela mostra "—").
export function toDisplay(value: Money): Money | undefined {
  const target = displayCurrency.value;
  if (value.currency === target) {
    return value;
  }
  const rate = rateState.value.result?.rate;
  return rate ? convert(value, target, rate, appData.value.settings.feePercent) : undefined;
}

export function formatDisplay(value: Money): string {
  const converted = toDisplay(value);
  return converted ? format(converted) : '—';
}
