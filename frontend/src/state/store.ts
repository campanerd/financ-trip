import {
  adjustGoalBalance,
  type AppData,
  type AssetPlan,
  assetGoal,
  averageSaving,
  canConvert,
  type CdiHistory,
  changeGoalYield,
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
  addGoal,
  isOpenGoal,
  reviewTripStart,
  startTrip,
  tripProgress,
  type TripStartChoices,
  tripStartDue,
  withdrawalsOf,
  claimUnassignedSavings,
  createGoal,
  defaultTripPlan,
  findGoal,
  type FundGrowth,
  type Goal,
  goalBalance,
  type GoalBalance,
  type GoalType,
  type GoalYield,
  isAssetGoal,
  mainGoalOf,
  monthlyGrowth,
  movesGoalFund,
  type NewGoal,
  removeGoal,
  renameGoal as renameGoalIn,
  updateGoalPlan,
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
  transferGoalFund,
  type TransactionInput,
  type TripCost,
  tripGoal,
  type TripPlan,
  unconfirmPlan,
  tripStatus,
  upsertById,
  withInstallments,
  upsertTransaction,
  type YearMonth,
  yearMonthOf,
} from '@financ-trip/backend';
import { computed, type Signal, signal } from '@preact/signals';
import { newId } from '../id';
import { openGoalId, route } from '../router';
import { cdiCache, cdiService, rateCache, rateService, repository } from './services';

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

// Guardar ou resgatar sem meta escolhida vale para a meta principal (ou outra que ainda junta)
export function saveTransaction(input: TransactionInput): void {
  const goalId = input.goalId ?? (movesGoalFund(input.kind) ? savingGoal.value?.id : undefined);
  const transaction = createTransaction({ ...input, goalId });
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

// O que muda ao levar a viagem para o mês; undefined quando não há o que começar
export const tripStartReview = computed(() =>
  reviewTripStart(appData.value, today(), cdiHistory.value),
);

// Chegou o mês da ida e a viagem ainda não foi levada para o mês?
export function isTripStartDue(): boolean {
  return tripStartDue(appData.value, yearMonthOf(today()));
}

// Leva a viagem para o controle do mês, tudo de uma vez
export function beginTrip(choices: TripStartChoices): void {
  updateData((data) => startTrip(data, choices, today(), newId, cdiHistory.value));
}

// Em que mês da estadia a viagem está; undefined enquanto ela não começou
export function currentTripProgress() {
  return tripProgress(appData.value.trip, yearMonthOf(today()));
}

// ---- Metas ----

// O tipo da meta em foco, ou 'unchosen' enquanto a pessoa não criou nenhuma
export type GoalChoice = GoalType | 'unchosen';

// A meta principal (estrela): é a do Resumo e a que recebe o "guardar" sem meta escolhida
export const mainGoal = computed(() => mainGoalOf(appData.value.goals, appData.value.mainGoalId));

// As metas que ainda juntam dinheiro: todas, menos a viagem que já começou
export const openGoals = computed(() => {
  const { goals, trip } = appData.value;
  return goals.filter((goal) => isOpenGoal(goal, trip));
});

// A meta que recebe o "guardar" quando nenhuma é escolhida: a principal, se ela ainda junta
export const savingGoal = computed<Goal | undefined>(
  () => findGoal(openGoals.value, mainGoal.value?.id) ?? openGoals.value[0],
);

// A meta em foco: a aberta na aba Metas e, fora dela, a principal. É dela que falam a tela da
// meta, os planos e a cor do app.
export const activeGoal = computed<Goal | undefined>(() => {
  const opened = route.value === 'goals' ? openGoalId.value : undefined;
  return findGoal(appData.value.goals, opened) ?? mainGoal.value;
});

export const goalType = computed<GoalChoice>(() => activeGoal.value?.type ?? 'unchosen');

// Cria a meta e devolve o id dela. Se nenhuma outra junta dinheiro, ela fica com o que foi guardado
// sem meta.
export function createNewGoal(input: Omit<NewGoal, 'id'>): string {
  const goal = createGoal({ ...input, id: newId() });
  updateData((data) => ({
    ...data,
    goals: addGoal(data.goals, goal),
    transactions: data.goals.every((item) => !isOpenGoal(item, data.trip))
      ? claimUnassignedSavings(data.transactions, goal.id)
      : data.transactions,
  }));
  return goal.id;
}

export function renameGoal(id: string, name: string): void {
  updateData((data) => ({ ...data, goals: renameGoalIn(data.goals, id, name) }));
}

export function setMainGoal(id: string): void {
  updateData((data) => ({ ...data, mainGoalId: id }));
}

// Para onde vai o dinheiro da caixinha de uma meta excluída: outra meta, ou de volta para o saldo
export type FundDestination =
  | { readonly kind: 'goal'; readonly goalId: string }
  | { readonly kind: 'balance'; readonly date: IsoDate };

// Exclui a meta. Com dinheiro na caixinha, `destination` diz para onde ele vai.
export function deleteGoal(id: string, destination?: FundDestination): void {
  updateData((data) => {
    let { goals, transactions } = data as {
      goals: readonly Goal[];
      transactions: typeof data.transactions;
    };
    if (destination?.kind === 'goal') {
      ({ goals, transactions } = transferGoalFund(
        goals,
        transactions,
        id,
        destination.goalId,
        today(),
        cdiHistory.value,
      ));
    } else if (destination?.kind === 'balance') {
      transactions = [...transactions, ...withdrawalsOf(fundOf(id), id, destination.date, newId)];
    }
    const { mainGoalId, ...rest } = data;
    return {
      ...rest,
      ...(mainGoalId !== id && mainGoalId !== undefined ? { mainGoalId } : {}),
      transactions,
      goals: removeGoal(goals, id),
      // O plano da viagem é um só: excluída a viagem, ele volta a ficar vazio
      ...(findGoal(data.goals, id)?.type === 'trip' ? { trip: defaultTripPlan } : {}),
    };
  });
}

// O que há na caixinha de uma meta hoje, com o rendimento estimado
function balanceOf(data: AppData, goalId: string | undefined, exceptId?: string): GoalBalance {
  const goal = findGoal(data.goals, goalId);
  if (!goal) {
    return {
      saved: emptyTotals,
      withdrawn: emptyTotals,
      earned: emptyTotals,
      balance: emptyTotals,
    };
  }
  return goalBalance(
    goal,
    data.transactions.filter((item) => item.id !== exceptId),
    today(),
    cdiHistory.value,
  );
}

// Quanto há na caixinha de uma meta. `exceptId`: deixa um lançamento de fora (o que está sendo
// editado), para conferir um resgate contra o que sobraria sem ele.
export function fundOf(goalId: string, exceptId?: string): Totals {
  return balanceOf(appData.value, goalId, exceptId).balance;
}

// O resgate cabe na caixinha? Sem cotação para converter a caixinha, não dá para conferir e passa.
export function fundCovers(goalId: string, value: Money, exceptId?: string): boolean {
  const available = totalsIn(
    fundOf(goalId, exceptId),
    value.currency,
    currentRates.value,
    appData.value.settings.feePercent,
  );
  return !available || value.cents <= available.cents;
}

// O plano do bem em foco (carro, imóvel ou meta livre); undefined na viagem
export const activeAssetPlan = computed<AssetPlan | undefined>(() => {
  const goal = activeGoal.value;
  return goal && isAssetGoal(goal) ? goal.plan : undefined;
});

// Muda o plano do bem em foco, sem tocar nas outras metas
export function updateAsset(change: (plan: AssetPlan) => AssetPlan): void {
  const goal = activeGoal.value;
  if (!goal || !isAssetGoal(goal)) {
    return;
  }
  updateData((data) => ({ ...data, goals: updateGoalPlan(data.goals, goal.id, change) }));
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

// A pessoa já confirmou o plano da meta em foco?
export function goalPlanConfirmed(): boolean {
  const goal = activeGoal.value;
  if (!goal) {
    return false;
  }
  return goal.type === 'trip' ? appData.value.trip.confirmed : goal.plan.confirmed;
}

// Confirma o plano da meta em foco
export function confirmGoalPlan(): void {
  if (goalType.value === 'trip') {
    updateTrip(confirmPlan);
  } else {
    updateAsset(confirmPlan);
  }
}

// ---- Rendimento ----

export type CdiState = {
  readonly loading: boolean;
  readonly history?: CdiHistory;
  readonly error?: string;
};

// Começa com o último CDI guardado, para o rendimento aparecer mesmo sem internet
export const cdiState = signal<CdiState>({ loading: false, history: cdiCache.load() });

export const cdiHistory = computed(() => cdiState.value.history);

// Desde quando o CDI é preciso: o primeiro dinheiro guardado numa meta que rende pelo CDI, ou o dia
// em que o rendimento dela foi apurado. Sem nenhuma meta assim, não há por que buscar.
export const cdiNeededSince = computed<IsoDate | undefined>(() => {
  const { goals, transactions } = appData.value;
  const starts = goals
    .filter((goal) => goal.yield?.kind === 'cdi')
    .map((goal) => {
      const first = transactions
        .filter((item) => item.goalId === goal.id)
        .reduce((oldest, item) => (item.date < oldest ? item.date : oldest), today());
      return goal.settled && goal.settled.date > first ? goal.settled.date : first;
    });
  return starts.length > 0 ? starts.reduce((a, b) => (a < b ? a : b)) : undefined;
});

export async function refreshCdi(): Promise<void> {
  const since = cdiNeededSince.value;
  if (!since || cdiState.value.loading) {
    return;
  }
  const { history } = cdiState.value;
  cdiState.value = { loading: true, history };
  try {
    cdiState.value = { loading: false, history: await cdiService.getSince(since) };
  } catch (error) {
    cdiState.value = {
      loading: false,
      history,
      error: error instanceof Error ? error.message : 'Não foi possível buscar o CDI.',
    };
  }
}

function changeGoal(id: string, change: (goal: Goal, data: AppData) => Goal): void {
  updateData((data) => ({
    ...data,
    goals: data.goals.map((goal) => (goal.id === id ? change(goal, data) : goal)),
  }));
}

// Informa, muda ou tira a taxa da caixinha, valendo de hoje em diante ou desde o primeiro depósito
export function saveGoalYield(
  goalId: string,
  next: GoalYield | undefined,
  since: 'today' | 'start',
): void {
  changeGoal(goalId, (goal, data) =>
    changeGoalYield(goal, next, since, data.transactions, today(), cdiHistory.value),
  );
}

// O saldo de hoje passa a ser o do extrato do banco
export function adjustFund(goalId: string, actual: Money): void {
  changeGoal(goalId, (goal, data) =>
    adjustGoalBalance(goal, data.transactions, today(), actual, cdiHistory.value),
  );
}

// O que foi colocado, resgatado e rendido na meta em foco
export const activeBalance = computed(() => balanceOf(appData.value, activeGoal.value?.id));

// O saldo da meta em foco e quanto ele cresce por mês, para as contas do futuro
export const activeGrowth = computed<FundGrowth | undefined>(() => {
  const { status } = goalOverview.value;
  return status
    ? { saved: status.saved, monthly: monthlyGrowth(activeGoal.value?.yield, cdiHistory.value) }
    : undefined;
});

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

// Meta, caixinha e quanto falta, já na moeda do botão € / R$ (recalcula sozinho quando algo muda).
// Sem meta, a caixinha fica vazia.
function statusOf(total: Totals, goalId: string | undefined) {
  const data = appData.value;
  const fund = balanceOf(data, goalId).balance;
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
  const data = appData.value;
  const goal = tripGoal(data.trip);
  const trip = data.goals.find((item) => item.type === 'trip');
  return { goal, ...statusOf(goal.total, trip?.id) };
});

// Quanto precisa juntar para a meta
function goalTotal(data: AppData, goal: Goal): Totals {
  return goal.type === 'trip' ? tripGoal(data.trip).total : assetGoal(goal.plan).total;
}

// Mês em que a meta precisa estar batida: o mês da ida, na viagem, ou o prazo do plano do bem.
// Sem mês, ou com a viagem já começada, não há prazo.
function deadlineOf(data: AppData, goal: Goal): YearMonth | undefined {
  if (!isOpenGoal(goal, data.trip)) {
    return undefined;
  }
  return goal.type === 'trip' ? data.trip.departureMonth : goal.plan.deadline;
}

export const goalDeadline = computed<YearMonth | undefined>(() => {
  const goal = activeGoal.value;
  return goal ? deadlineOf(appData.value, goal) : undefined;
});

// Quanto a pessoa guardou por mês na caixinha da meta em foco, em média, na moeda do botão € / R$.
// Sem mês guardado ou sem cotação para converter, não há média.
export const savingAverage = computed<Money | undefined>(() => {
  const data = appData.value;
  const history = savingHistory(data.transactions, yearMonthOf(today()), activeGoal.value?.id);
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

function overviewOf(goal: Goal | undefined) {
  const total = goal ? goalTotal(appData.value, goal) : emptyTotals;
  return { total, ...statusOf(total, goal?.id) };
}

// A meta em foco, seja viagem ou bem: é o que o Resumo e o topo da tela mostram
export const goalOverview = computed(() => overviewOf(activeGoal.value));

// Progresso para ordenar: meta sem plano (sem valor) fica atrás de qualquer outra
function progressOf(status: ReturnType<typeof overviewOf>['status']): number {
  return status && status.goal.cents > 0 ? status.progress : -1;
}

// Todas as metas com o quanto falta de cada uma. A principal (estrela) vem primeiro; as outras,
// da mais perto de bater para a mais longe. Empate fica na ordem em que foram criadas.
export const goalOverviews = computed(() => {
  const data = appData.value;
  const mainId = mainGoal.value?.id;
  return data.goals
    .map((goal) => ({ goal, deadline: deadlineOf(data, goal), ...overviewOf(goal) }))
    .sort(
      (a, b) =>
        Number(b.goal.id === mainId) - Number(a.goal.id === mainId) ||
        progressOf(b.status) - progressOf(a.status),
    );
});
