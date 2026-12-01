import {
  type AppData,
  convert,
  createTransaction,
  type Currency,
  format,
  type IsoDate,
  type Money,
  type RateResult,
  removeTransaction,
  systemClock,
  todayIso,
  type Totals,
  totalsIn,
  type TransactionInput,
  upsertTransaction,
  type YearMonth,
  yearMonthOf,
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

export function today(): IsoDate {
  return todayIso(systemClock);
}

// Mês aberto na aba "Mês" (não é salvo: o app sempre abre no mês atual)
export const selectedMonth = signal<YearMonth>(yearMonthOf(today()));

// ---- Lançamentos ----

export function saveTransaction(input: TransactionInput): void {
  const transaction = createTransaction(input);
  updateData((data) => ({
    ...data,
    transactions: upsertTransaction(data.transactions, transaction),
  }));
}

export function deleteTransaction(id: string): void {
  updateData((data) => ({ ...data, transactions: removeTransaction(data.transactions, id) }));
}

// ---- Cotação ----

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

// ---- Exibição na moeda escolhida (botão € / R$) ----

export const displayCurrency = computed<Currency>(() => appData.value.settings.displayCurrency);

// Sem cotação, só dá para mostrar o que já está na mesma moeda; o resto fica indefinido ("—")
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

export function totalsToDisplay(totals: Totals): Money | undefined {
  return totalsIn(
    totals,
    displayCurrency.value,
    rateState.value.result?.rate,
    appData.value.settings.feePercent,
  );
}

export function formatTotals(totals: Totals): string {
  const value = totalsToDisplay(totals);
  return value ? format(value) : '—';
}
