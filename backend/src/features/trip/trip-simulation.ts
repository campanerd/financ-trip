import { type Currency, type Money, money } from '../../shared/money';
import type { ExchangeRate } from '../rates/exchange-rate';
import { combineTotals, type Totals, totalsIn } from '../rates/totals';
import { monthTotals, tripGoal } from './trip-goal';
import type { TripPlan } from './trip-plan';

export type TripSimulation = {
  // Meses da estadia no plano
  readonly months: number;
  // Os gastos únicos (passagem, seguro...) cabem no valor
  readonly oneOffsCovered: boolean;
  // Meses inteiros que o valor paga, depois dos gastos únicos
  readonly coveredMonths: number;
  // Pedaço do mês seguinte que ainda dá para pagar, de 0 a 1 (0 quando cobre tudo)
  readonly partialMonth: number;
  // Quanto falta para a meta inteira (zero quando o valor basta)
  readonly missing: Money;
  // Quanto sobra depois da meta inteira (zero enquanto não basta)
  readonly surplus: Money;
};

// "E se eu tivesse X?": com um valor, quantos meses da estadia ficam pagos e quanto falta ou sobra.
// O valor paga primeiro os gastos únicos, depois os meses em ordem e por último a reserva.
// Sem cotação e com moedas misturadas, não dá para dizer.
export function simulateTrip(
  plan: TripPlan,
  available: Money,
  rate: ExchangeRate | undefined,
  feePercent = 0,
): TripSimulation | undefined {
  const target: Currency = available.currency;
  const inTarget = (totals: Totals) => totalsIn(totals, target, rate, feePercent)?.cents;

  const goal = tripGoal(plan);
  const total = inTarget(goal.total);
  const oneOffs = inTarget(goal.oneOffCosts);
  const withoutReserve = inTarget(combineTotals(goal.oneOffCosts, goal.livingCosts));
  const monthly = Array.from({ length: plan.months }, (_, index) =>
    inTarget(monthTotals(plan, index + 1)),
  );
  if (total === undefined || oneOffs === undefined || withoutReserve === undefined) {
    return undefined;
  }
  if (monthly.some((cents) => cents === undefined)) {
    return undefined;
  }

  const cents = available.cents;
  const result = {
    months: plan.months,
    missing: money(Math.max(0, total - cents), target),
    surplus: money(Math.max(0, cents - total), target),
  };

  // Pelo total (e não mês a mês) para o arredondamento da conversão não deixar um mês de fora
  if (cents >= withoutReserve) {
    return { ...result, oneOffsCovered: true, coveredMonths: plan.months, partialMonth: 0 };
  }
  if (cents < oneOffs) {
    return { ...result, oneOffsCovered: false, coveredMonths: 0, partialMonth: 0 };
  }

  let left = cents - oneOffs;
  let coveredMonths = 0;
  let partialMonth = 0;
  for (const cost of monthly as number[]) {
    if (left < cost) {
      partialMonth = left / cost;
      break;
    }
    left -= cost;
    coveredMonths++;
  }
  return { ...result, oneOffsCovered: true, coveredMonths, partialMonth };
}
