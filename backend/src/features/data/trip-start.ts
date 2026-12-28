import { DomainError } from '../../shared/domain-error';
import { addMonths, type IsoDate, monthsBetween, type YearMonth } from '../../shared/iso-date';
import type { Money } from '../../shared/money';
import { createRecurringItem, type RecurringItem } from '../dues/recurring-item';
import { changeGoalYield, goalBalance, withdrawalsOf } from '../goal/goal-balance';
import type { Goal } from '../goal/goal';
import { createTransaction } from '../ledger/transaction';
import type { CdiHistory } from '../rates/cdi';
import type { Totals } from '../rates/totals';
import { costForMonth, type OneOffCost, type TripCost, type TripPlan } from '../trip/trip-plan';
import type { AppData } from './app-data';

// Quando a viagem começa, o plano dela passa a ser o controle do mês: a caixinha volta para o saldo,
// as contas de casa terminam e os gastos do plano viram contas fixas.

// Um gasto mensal do plano num trecho de meses seguidos com o mesmo valor
export type TripBill = {
  readonly name: string;
  readonly amount: Money;
  readonly startMonth: YearMonth;
  readonly endMonth: YearMonth;
};

// O que vai acontecer, para a pessoa revisar antes de confirmar
export type TripStartReview = {
  // O que há na caixinha da viagem e volta para o saldo do mês
  readonly fund: Totals;
  // Contas fixas de despesa que terminam no mês antes da ida
  readonly endingBills: readonly RecurringItem[];
  // Entradas fixas que valem no mês da ida: a pessoa decide quais continuam
  readonly incomes: readonly RecurringItem[];
  // Contas fixas novas, a partir dos gastos mensais do plano
  readonly newBills: readonly TripBill[];
  // A pessoa desmarca os que já lançou
  readonly oneOffCosts: readonly OneOffCost[];
};

export type TripStartChoices = {
  readonly keptIncomeIds: readonly string[];
  readonly oneOffIds: readonly string[];
};

const tripOf = (goals: readonly Goal[]) => goals.find((goal) => goal.type === 'trip');

// Ainda acontece no mês da ida, ou depois dele
const reaches = (item: RecurringItem, month: YearMonth) =>
  item.endMonth === undefined || item.endMonth >= month;

// Os trechos de um gasto mensal dentro da estadia: um para cada valor seguido
function billsOf(cost: TripCost, plan: TripPlan, departure: YearMonth): TripBill[] {
  const bills: TripBill[] = [];
  for (let month = 1; month <= plan.months; month++) {
    const amount = costForMonth(cost, month);
    if (!amount) {
      continue;
    }
    const calendarMonth = addMonths(departure, month - 1);
    const last = bills[bills.length - 1];
    if (
      last &&
      last.endMonth === addMonths(calendarMonth, -1) &&
      last.amount.cents === amount.cents &&
      last.amount.currency === amount.currency
    ) {
      bills[bills.length - 1] = { ...last, endMonth: calendarMonth };
    } else {
      bills.push({ name: cost.name, amount, startMonth: calendarMonth, endMonth: calendarMonth });
    }
  }
  return bills;
}

// undefined quando não há o que começar: sem meta de viagem, sem mês da ida ou já começada
export function reviewTripStart(
  data: AppData,
  today: IsoDate,
  cdi?: CdiHistory,
): TripStartReview | undefined {
  const goal = tripOf(data.goals);
  const { trip } = data;
  const departure = trip.departureMonth;
  if (!goal || !departure || trip.startedAt) {
    return undefined;
  }
  return {
    fund: goalBalance(goal, data.transactions, today, cdi).balance,
    // Uma conta que só começa na ida (ou depois) já foi pensada para a viagem: fica como está
    endingBills: data.recurringItems.filter(
      (item) => item.kind === 'expense' && item.startMonth < departure && reaches(item, departure),
    ),
    incomes: data.recurringItems.filter(
      (item) => item.kind === 'income' && reaches(item, departure),
    ),
    newBills: trip.monthlyCosts.flatMap((cost) => billsOf(cost, trip, departure)),
    oneOffCosts: trip.oneOffCosts,
  };
}

// Termina no mês antes da ida; o que só começaria depois disso não chega a acontecer
function endBefore(item: RecurringItem, departure: YearMonth): RecurringItem[] {
  return item.startMonth < departure ? [{ ...item, endMonth: addMonths(departure, -1) }] : [];
}

// Leva a viagem para o mês, num passo só. As compras parceladas continuam como estão.
export function startTrip(
  data: AppData,
  choices: TripStartChoices,
  today: IsoDate,
  createId: () => string,
  cdi?: CdiHistory,
): AppData {
  const review = reviewTripStart(data, today, cdi);
  const goal = tripOf(data.goals);
  const departure = data.trip.departureMonth;
  if (!review || !goal || !departure) {
    throw new DomainError('Informe o mês da ida antes de começar a viagem.');
  }
  const ending = new Set([
    ...review.endingBills.map((item) => item.id),
    ...review.incomes
      .filter((item) => !choices.keptIncomeIds.includes(item.id))
      .map((item) => item.id),
  ]);
  const transactions = [
    ...data.transactions,
    ...withdrawalsOf(review.fund, goal.id, today, createId),
  ];
  // A caixinha esvaziou: tira a taxa, para não sobrar centavo rendendo
  const emptied = goal.yield
    ? changeGoalYield(goal, undefined, 'today', transactions, today, cdi)
    : goal;

  return {
    ...data,
    transactions: [
      ...transactions,
      ...review.oneOffCosts
        .filter((cost) => choices.oneOffIds.includes(cost.id))
        .map((cost) =>
          createTransaction({
            id: createId(),
            kind: 'expense',
            amount: cost.amount,
            date: today,
            description: cost.name,
          }),
        ),
    ],
    recurringItems: [
      ...data.recurringItems.flatMap((item) =>
        ending.has(item.id) ? endBefore(item, departure) : [item],
      ),
      ...review.newBills.map((bill) =>
        createRecurringItem({
          id: createId(),
          kind: 'expense',
          amount: bill.amount,
          description: bill.name,
          dayOfMonth: 1,
          startMonth: bill.startMonth,
          endMonth: bill.endMonth,
        }),
      ),
    ],
    goals: data.goals.map((item) => (item.id === goal.id ? emptied : item)),
    trip: { ...data.trip, startedAt: today },
  };
}

// Está na hora de começar: chegou o mês da ida e a pessoa ainda não levou a viagem para o mês
export function tripStartDue(data: AppData, month: YearMonth): boolean {
  const { departureMonth, startedAt } = data.trip;
  return !!tripOf(data.goals) && !startedAt && !!departureMonth && departureMonth <= month;
}

export type TripProgress = {
  // Já começada no app, mas o mês da ida ainda não chegou; em andamento; ou terminada
  readonly stage: 'upcoming' | 'ongoing' | 'finished';
  // Mês atual da estadia (0 antes da ida; o último depois do fim)
  readonly month: number;
  readonly months: number;
};

// Em que ponto da estadia a viagem está; undefined enquanto ela não começou
export function tripProgress(plan: TripPlan, month: YearMonth): TripProgress | undefined {
  if (!plan.startedAt || !plan.departureMonth) {
    return undefined;
  }
  const current = monthsBetween(plan.departureMonth, month) + 1;
  const { months } = plan;
  if (current < 1) {
    return { stage: 'upcoming', month: 0, months };
  }
  return current > months
    ? { stage: 'finished', month: months, months }
    : { stage: 'ongoing', month: current, months };
}

// A viagem já começada não recebe mais dinheiro: a caixinha dela voltou para o mês
export function isOpenGoal(goal: Goal, plan: TripPlan): boolean {
  return goal.type !== 'trip' || plan.startedAt === undefined;
}
