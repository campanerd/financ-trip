import { addMonths, type YearMonth } from '../../shared/iso-date';
import { type Currency, type Money, money } from '../../shared/money';
import type { ExchangeRate } from '../rates/exchange-rate';
import {
  addToTotals,
  combineTotals,
  emptyTotals,
  sumMoney,
  type Totals,
  totalsIn,
} from '../rates/totals';
import { costForMonth, type Reserve, type TripPlan } from './trip-plan';

export type TripGoal = {
  // Soma dos gastos mensais em todos os meses da estadia
  readonly livingCosts: Totals;
  readonly oneOffCosts: Totals;
  readonly reserve: Totals;
  // Quanto precisa juntar: tudo acima somado
  readonly total: Totals;
};

// Gastos de um mês da viagem (1 = primeiro mês)
export function monthTotals(plan: TripPlan, month: number): Totals {
  return plan.monthlyCosts.reduce((totals, cost) => {
    const amount = costForMonth(cost, month);
    return amount ? addToTotals(totals, amount) : totals;
  }, emptyTotals);
}

// Reserva de emergência em cima do que já precisa ser juntado: valor fixo ou percentual do subtotal
export function reserveTotals(reserve: Reserve, subtotal: Totals): Totals {
  if (reserve.kind === 'fixed') {
    return addToTotals(emptyTotals, reserve.amount);
  }
  if (reserve.kind === 'percent') {
    const share = reserve.percent / 100;
    return { BRL: Math.round(subtotal.BRL * share), EUR: Math.round(subtotal.EUR * share) };
  }
  return emptyTotals;
}

export function tripGoal(plan: TripPlan): TripGoal {
  let livingCosts = emptyTotals;
  for (let month = 1; month <= plan.months; month++) {
    livingCosts = combineTotals(livingCosts, monthTotals(plan, month));
  }
  const oneOffCosts = sumMoney(plan.oneOffCosts.map((cost) => cost.amount));
  const subtotal = combineTotals(livingCosts, oneOffCosts);
  const reserve = reserveTotals(plan.reserve, subtotal);

  return { livingCosts, oneOffCosts, reserve, total: combineTotals(subtotal, reserve) };
}

export type TripMonth = {
  readonly month: number;
  // Mês do calendário, quando o mês da ida foi informado
  readonly calendarMonth?: YearMonth;
  readonly totals: Totals;
};

// Mês a mês da estadia, para mostrar onde o gasto muda
export function tripSchedule(plan: TripPlan): TripMonth[] {
  return Array.from({ length: plan.months }, (_, index) => {
    const month = index + 1;
    return {
      month,
      ...(plan.departureMonth ? { calendarMonth: addMonths(plan.departureMonth, index) } : {}),
      totals: monthTotals(plan, month),
    };
  });
}

export type TripStatus = {
  readonly goal: Money;
  readonly saved: Money;
  // Quanto ainda falta (zero quando já bateu a meta)
  readonly missing: Money;
  // Quanto passou da meta (zero enquanto não bateu)
  readonly surplus: Money;
  // De 0 a 1
  readonly progress: number;
};

// Meta x caixinha numa moeda só. Sem cotação e com moedas misturadas, não dá para dizer.
export function tripStatus(
  goal: Totals,
  fund: Totals,
  target: Currency,
  rate: ExchangeRate | undefined,
  feePercent = 0,
): TripStatus | undefined {
  const goalValue = totalsIn(goal, target, rate, feePercent);
  const savedValue = totalsIn(fund, target, rate, feePercent);
  if (!goalValue || !savedValue) {
    return undefined;
  }
  const difference = goalValue.cents - savedValue.cents;
  let progress = savedValue.cents > 0 ? 1 : 0;
  if (goalValue.cents > 0) {
    progress = Math.min(1, Math.max(0, savedValue.cents / goalValue.cents));
  }
  return {
    goal: goalValue,
    saved: savedValue,
    missing: money(Math.max(0, difference), target),
    surplus: money(Math.max(0, -difference), target),
    progress,
  };
}
