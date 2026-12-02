import {
  type AppData,
  type AssetPlan,
  assetGoal,
  combineTotals,
  confirmDue,
  convert,
  createPlannedEntry,
  createRecurringItem,
  createTransaction,
  type Currency,
  dateInMonth,
  dismissDue,
  type DueItem,
  type DuesState,
  expectedTotals,
  format,
  type GoalType,
  type IsoDate,
  type Money,
  type OneOffCost,
  pendingDues,
  type PlannedEntryInput,
  postponeDue,
  type RateResult,
  type RecurringItemInput,
  removeById,
  removeTransaction,
  sumMoney,
  systemClock,
  todayIso,
  type Totals,
  totalsIn,
  type TransactionInput,
  type TripCost,
  tripFund,
  tripGoal,
  type TripPlan,
  tripStatus,
  upsertById,
  upsertTransaction,
  withGoalType,
  type YearMonth,
  yearMonthOf,
} from '@financ-trip/backend';
import { computed, signal } from '@preact/signals';
import { newId } from '../id';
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

// ---- Previstas e contas fixas ----

export function duesOf(data: AppData): DuesState {
  return {
    plannedEntries: data.plannedEntries,
    recurringItems: data.recurringItems,
    recurringOverrides: data.recurringOverrides,
  };
}

export function savePlannedEntry(input: PlannedEntryInput): void {
  const entry = createPlannedEntry(input);
  updateData((data) => ({ ...data, plannedEntries: upsertById(data.plannedEntries, entry) }));
}

export function saveRecurringItem(input: RecurringItemInput): void {
  const item = createRecurringItem(input);
  updateData((data) => ({ ...data, recurringItems: upsertById(data.recurringItems, item) }));
}

export function deleteRecurringItem(id: string): void {
  updateData((data) => ({ ...data, recurringItems: removeById(data.recurringItems, id) }));
}

// "Sim": a previsão vira lançamento no mesmo passo, sem chance de ficar pela metade
export function confirmDueItem(item: DueItem, date: IsoDate, amount?: Money): void {
  updateData((data) => {
    const result = confirmDue(duesOf(data), item, newId(), date, amount);
    return {
      ...data,
      ...result.state,
      transactions: upsertTransaction(data.transactions, result.transaction),
    };
  });
}

export function postponeDueItem(item: DueItem, date: IsoDate): void {
  updateData((data) => ({ ...data, ...postponeDue(duesOf(data), item, date) }));
}

export function dismissDueItem(item: DueItem): void {
  updateData((data) => ({ ...data, ...dismissDue(duesOf(data), item) }));
}

// O que ainda vai entrar: previstas e entradas fixas em aberto até o fim do mês, mais as previstas depois
export function upcomingIncome(data: AppData, month: YearMonth): Totals {
  const endOfMonth = dateInMonth(month, 31);
  const open = pendingDues(duesOf(data), data.transactions, endOfMonth);
  const later = data.plannedEntries.filter(
    (entry) => entry.kind === 'income' && entry.dueDate > endOfMonth,
  );
  return combineTotals(expectedTotals(open).income, sumMoney(later.map((entry) => entry.amount)));
}

// ---- Viagem ----

export function updateTrip(change: (plan: TripPlan) => TripPlan): void {
  updateData((data) => ({ ...data, trip: change(data.trip) }));
}

export function saveTripCost(cost: TripCost): void {
  updateTrip((plan) => ({ ...plan, monthlyCosts: upsertById(plan.monthlyCosts, cost) }));
}

export function deleteTripCost(id: string): void {
  updateTrip((plan) => ({ ...plan, monthlyCosts: removeById(plan.monthlyCosts, id) }));
}

export function saveOneOffCost(cost: OneOffCost): void {
  updateTrip((plan) => ({ ...plan, oneOffCosts: upsertById(plan.oneOffCosts, cost) }));
}

export function deleteOneOffCost(id: string): void {
  updateTrip((plan) => ({ ...plan, oneOffCosts: removeById(plan.oneOffCosts, id) }));
}

// ---- Tipo da meta e plano de bem (carro, imóvel, outra) ----

export const goalType = computed<GoalType>(() => appData.value.goal.type);

export function selectGoalType(type: GoalType): void {
  updateData((data) => ({ ...data, goal: withGoalType(data.goal, type) }));
}

export function updateAsset(change: (plan: AssetPlan) => AssetPlan): void {
  updateData((data) => ({ ...data, asset: change(data.asset) }));
}

export function saveAssetExtraCost(cost: OneOffCost): void {
  updateAsset((plan) => ({ ...plan, extraCosts: upsertById(plan.extraCosts, cost) }));
}

export function deleteAssetExtraCost(id: string): void {
  updateAsset((plan) => ({ ...plan, extraCosts: removeById(plan.extraCosts, id) }));
}

// O plano do tipo atual já tem algo preenchido? Só então vale pedir confirmação ao trocar de plano.
export function goalHasData(data: AppData): boolean {
  if (data.goal.type === 'trip') {
    const plan = data.trip;
    return (
      plan.monthlyCosts.length > 0 || plan.oneOffCosts.length > 0 || plan.reserve.kind !== 'none'
    );
  }
  const plan = data.asset;
  return plan.value !== undefined || plan.extraCosts.length > 0 || plan.reserve.kind !== 'none';
}

// ---- Cotação ----

export type RateState = {
  readonly loading: boolean;
  readonly result?: RateResult;
  readonly error?: string;
};

// Começa com a última cotação guardada, para o app abrir com números mesmo sem internet
const cached = rateCache.load('EUR');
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
    rateState.value = {
      loading: false,
      result: await rateService.getRate({ currency: 'EUR', force }),
    };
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

// Meta, caixinha e quanto falta, já na moeda do botão € / R$ (recalcula sozinho quando algo muda)
function statusOf(total: Totals) {
  const data = appData.value;
  const fund = tripFund(data.transactions);
  return {
    fund,
    status: tripStatus(
      total,
      fund,
      displayCurrency.value,
      rateState.value.result?.rate,
      data.settings.feePercent,
    ),
  };
}

// Detalhes do plano da viagem (custo de vida, gastos únicos, reserva)
export const tripOverview = computed(() => {
  const goal = tripGoal(appData.value.trip);
  return { goal, ...statusOf(goal.total) };
});

// A meta do tipo escolhido, seja viagem ou bem: é o que o Resumo e o topo da tela mostram
export const goalOverview = computed(() => {
  const data = appData.value;
  const total = data.goal.type === 'trip' ? tripGoal(data.trip).total : assetGoal(data.asset).total;
  return { total, ...statusOf(total) };
});

// Detalhes do plano de bem (valor, custos extras, reserva)
export const assetOverview = computed(() => assetGoal(appData.value.asset));
