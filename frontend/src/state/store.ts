import {
  type AppData,
  type AssetPlan,
  assetGoal,
  averageSaving,
  canConvert,
  combineTotals,
  confirmDue,
  confirmPlan,
  convert,
  createPlannedEntry,
  createRecurringItem,
  createInstallmentPurchase,
  createTransaction,
  type Currency,
  type CurrencySwitch,
  dateInMonth,
  dismissDue,
  type DueItem,
  type DuesState,
  emptyTotals,
  expectedTotals,
  type ForeignCurrency,
  format,
  type GoalType,
  type InstallmentPurchaseInput,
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
  savingHistory,
  sumMoney,
  switchForeignCurrency,
  systemClock,
  todayIso,
  type Totals,
  ratesFrom,
  totalsIn,
  type TransactionInput,
  type TripCost,
  tripFund,
  tripGoal,
  type TripPlan,
  unconfirmPlan,
  tripStatus,
  upsertById,
  withInstallments,
  upsertTransaction,
  withGoalType,
  type YearMonth,
  yearMonthOf,
} from '@financ-trip/backend';
import { computed, type Signal, signal } from '@preact/signals';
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

// ---- Compras parceladas ----

// Lançamentos com as parcelas que já entraram (até o mês atual): é o que vale para o saldo
export const ledger = computed(() => {
  const data = appData.value;
  return withInstallments(data.transactions, data.installmentPurchases, yearMonthOf(today()));
});

// Lançamentos com todas as parcelas, inclusive as dos próximos meses: a aba Mês de um mês que
// ainda vai chegar já mostra as parcelas dele
export const ledgerWithFuture = computed(() => {
  const data = appData.value;
  return withInstallments(data.transactions, data.installmentPurchases);
});

// Salva a compra; as parcelas aparecem sozinhas, cada uma no seu mês
export function saveInstallmentPurchase(input: InstallmentPurchaseInput): void {
  const purchase = createInstallmentPurchase(input);
  updateData((data) => ({
    ...data,
    installmentPurchases: upsertById(data.installmentPurchases, purchase),
  }));
}

// Apaga a compra e, com ela, todas as parcelas (inclusive as que já entraram)
export function deleteInstallmentPurchase(id: string): void {
  updateData((data) => ({
    ...data,
    installmentPurchases: removeById(data.installmentPurchases, id),
  }));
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

export function deletePlannedEntry(id: string): void {
  updateData((data) => ({ ...data, plannedEntries: removeById(data.plannedEntries, id) }));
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

// Mudança feita no cartão do plano da viagem: tira a confirmação, para a pessoa confirmar de novo
export function editTripPlan(change: (plan: TripPlan) => TripPlan): void {
  updateTrip((plan) => unconfirmPlan(change(plan)));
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

// O tipo da meta, ou 'unchosen' enquanto a pessoa ainda não escolheu
export type GoalChoice = GoalType | 'unchosen';

export const goalType = computed<GoalChoice>(() => appData.value.goal.type ?? 'unchosen');

export function selectGoalType(type: GoalType): void {
  updateData((data) => ({ ...data, goal: withGoalType(data.goal, type) }));
}

// Muda o plano do bem escolhido como meta (carro, imóvel ou outra), sem tocar nos dos outros tipos
export function updateAsset(change: (plan: AssetPlan) => AssetPlan): void {
  updateData((data) => {
    const type = data.goal.type;
    if (type === undefined || type === 'trip') {
      return data;
    }
    return { ...data, assets: { ...data.assets, [type]: change(data.assets[type]) } };
  });
}

// Mudança feita no cartão do plano de um bem: tira a confirmação, para a pessoa confirmar de novo
export function editAssetPlan(change: (plan: AssetPlan) => AssetPlan): void {
  updateAsset((plan) => unconfirmPlan(change(plan)));
}

export function saveAssetExtraCost(cost: OneOffCost): void {
  updateAsset((plan) => ({ ...plan, extraCosts: upsertById(plan.extraCosts, cost) }));
}

export function deleteAssetExtraCost(id: string): void {
  updateAsset((plan) => ({ ...plan, extraCosts: removeById(plan.extraCosts, id) }));
}

// A pessoa já confirmou o plano do tipo atual da meta?
export function goalPlanConfirmed(data: AppData): boolean {
  const type = data.goal.type;
  if (type === undefined) {
    return false;
  }
  return type === 'trip' ? data.trip.confirmed : data.assets[type].confirmed;
}

// Confirma o plano do tipo atual da meta
export function confirmGoalPlan(): void {
  if (goalType.value === 'trip') {
    updateTrip(confirmPlan);
  } else {
    updateAsset(confirmPlan);
  }
}

// ---- Cotação ----

export type RateState = {
  readonly loading: boolean;
  readonly result?: RateResult;
  readonly error?: string;
};

// Moeda de fora do app (a do destino): é dela a cotação buscada e mostrada
export const foreignCurrency = computed<ForeignCurrency>(
  () => appData.value.settings.foreignCurrency,
);

function cachedResult(currency: ForeignCurrency): RateResult | undefined {
  const cached = rateCache.load(currency);
  return cached ? { rate: cached, stale: false } : undefined;
}

// Começa com a última cotação guardada, para o app abrir com números mesmo sem internet
export const rateState = signal<RateState>({
  loading: false,
  result: cachedResult(foreignCurrency.value),
});

// A cotação que vale agora: só a da moeda de fora atual (logo depois de trocar de moeda,
// a cotação da moeda antiga não pode ser usada nas contas)
export const currentRate = computed(() => {
  const rate = rateState.value.result?.rate;
  return rate?.currency === foreignCurrency.value ? rate : undefined;
});

// Troca a moeda do destino. "convert": os valores na moeda antiga são convertidos pela cotação
// de hoje das duas moedas; "keep": ficam com os mesmos números. Sem cotação, nada muda (erro).
// A moeda do destino faz parte do plano da viagem: trocá-la pede para confirmar o plano de novo
export async function changeForeignCurrency(
  next: ForeignCurrency,
  mode: 'convert' | 'keep',
): Promise<void> {
  const switchAndUnconfirm = (data: AppData, currencySwitch: CurrencySwitch): AppData => {
    const switched = switchForeignCurrency(data, next, currencySwitch);
    return { ...switched, trip: unconfirmPlan(switched.trip) };
  };

  if (mode === 'keep') {
    updateData((data) => switchAndUnconfirm(data, { kind: 'keep' }));
    return;
  }
  const from = (await rateService.getRate({ currency: foreignCurrency.value })).rate;
  const to = (await rateService.getRate({ currency: next })).rate;
  updateData((data) => switchAndUnconfirm(data, { kind: 'convert', from, to }));
}

// Moedas com busca em andamento, para não buscar a mesma duas vezes ao mesmo tempo
const fetching = new Set<ForeignCurrency>();

// Busca a cotação de `wanted()` e guarda em `state`. Começa pela anterior ou pela guardada, para
// as contas não sumirem enquanto busca; sem internet, fica com ela e mostra o erro.
async function fetchRateInto(
  state: Signal<RateState>,
  wanted: () => ForeignCurrency | undefined,
  force: boolean,
): Promise<void> {
  const currency = wanted();
  if (!currency || fetching.has(currency)) {
    return;
  }
  fetching.add(currency);
  const current = state.value.result;
  const previous = current?.rate.currency === currency ? current : cachedResult(currency);
  state.value = { loading: true, result: previous };
  try {
    const result = await rateService.getRate({ currency, force });
    // Se a moeda mudou enquanto buscava, essa resposta já não serve
    if (wanted() === currency) {
      state.value = { loading: false, result };
    }
  } catch (error) {
    if (wanted() === currency) {
      state.value = {
        loading: false,
        result: previous,
        error: error instanceof Error ? error.message : 'Não foi possível buscar a cotação.',
      };
    }
  } finally {
    fetching.delete(currency);
  }
}

export function refreshRate(force = false): Promise<void> {
  return fetchRateInto(rateState, () => foreignCurrency.value, force);
}

// ---- Exibição na moeda escolhida (botão de moeda no topo) ----

export const displayCurrency = computed<Currency>(() => appData.value.settings.displayCurrency);

// Moeda de exibição que não é o real nem a do destino (ex.: viagem em euro, app mostrado em
// dólar): precisa da própria cotação para as contas passarem pelo real
export const extraCurrency = computed<ForeignCurrency | undefined>(() => {
  const display = displayCurrency.value;
  return display === 'BRL' || display === foreignCurrency.value ? undefined : display;
});

export const extraRateState = signal<RateState>({
  loading: false,
  result: extraCurrency.value ? cachedResult(extraCurrency.value) : undefined,
});

export function refreshExtraRate(force = false): Promise<void> {
  return fetchRateInto(extraRateState, () => extraCurrency.value, force);
}

// Todas as cotações que valem agora: a do destino e, se for o caso, a da moeda de exibição
export const currentRates = computed(() => {
  const extra = extraRateState.value.result?.rate;
  return ratesFrom(
    currentRate.value,
    extra && extra.currency === extraCurrency.value ? extra : undefined,
  );
});

// Moeda que um valor novo começa usando: a de exibição, quando dá para salvar nela (real ou a do
// destino). Mostrando numa terceira moeda, começa em reais.
export const inputCurrency = computed<Currency>(() =>
  extraCurrency.value === undefined ? displayCurrency.value : 'BRL',
);

// Sem cotação, só dá para mostrar o que já está na mesma moeda; o resto fica indefinido ("—")
export function toDisplay(value: Money): Money | undefined {
  const target = displayCurrency.value;
  if (value.currency === target) {
    return value;
  }
  const rates = currentRates.value;
  return canConvert(value.currency, target, rates)
    ? convert(value, target, rates, appData.value.settings.feePercent)
    : undefined;
}

export function formatDisplay(value: Money): string {
  const converted = toDisplay(value);
  return converted ? format(converted) : '—';
}

export function totalsToDisplay(totals: Totals): Money | undefined {
  return totalsIn(
    totals,
    displayCurrency.value,
    currentRates.value,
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
      currentRates.value,
      data.settings.feePercent,
    ),
  };
}

// Detalhes do plano da viagem (custo de vida, gastos únicos, reserva)
export const tripOverview = computed(() => {
  const goal = tripGoal(appData.value.trip);
  return { goal, ...statusOf(goal.total) };
});

// Quanto precisa juntar para a meta escolhida. Sem tipo escolhido, ainda não há meta.
function goalTotal(data: AppData): Totals {
  const type = data.goal.type;
  if (type === undefined) {
    return emptyTotals;
  }
  return type === 'trip' ? tripGoal(data.trip).total : assetGoal(data.assets[type]).total;
}

// Mês em que a meta precisa estar batida: o mês da ida, na viagem, ou o prazo do plano do bem.
// Sem mês, não há prazo.
export const goalDeadline = computed<YearMonth | undefined>(() => {
  const data = appData.value;
  const type = data.goal.type;
  if (type === undefined) {
    return undefined;
  }
  return type === 'trip' ? data.trip.departureMonth : data.assets[type].deadline;
});

// Quanto a pessoa guardou por mês, em média, na moeda do botão € / R$. Sem mês guardado ou sem
// cotação para converter, não há média.
export const savingAverage = computed<Money | undefined>(() => {
  const data = appData.value;
  const history = savingHistory(data.transactions, yearMonthOf(today()));
  if (!history) {
    return undefined;
  }
  const saved = totalsIn(
    history.saved,
    displayCurrency.value,
    currentRates.value,
    data.settings.feePercent,
  );
  return saved ? averageSaving(saved, history.months) : undefined;
});

// A meta do tipo escolhido, seja viagem ou bem: é o que o Resumo e o topo da tela mostram
export const goalOverview = computed(() => {
  const data = appData.value;
  const total = goalTotal(data);
  return { total, ...statusOf(total) };
});
