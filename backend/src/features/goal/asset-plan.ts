import { DomainError } from '../../shared/domain-error';
import { isYearMonth, type YearMonth } from '../../shared/iso-date';
import type { Money } from '../../shared/money';
import { isRecord, readArray, readMoney, readNumber, readString } from '../../shared/parse';
import { addToTotals, combineTotals, emptyTotals, sumMoney, type Totals } from '../rates/totals';
import { reserveTotals } from '../trip/trip-goal';
import type { AssetGoalType } from './goal';
import { readConfirmed } from './plan-confirmation';
import {
  type OneOffCost,
  parseOneOffCost,
  parseReserve,
  type Reserve,
  withReserve,
} from '../trip/trip-plan';

// Como o bem vai ser pago: tudo à vista ou com uma entrada (percentual do valor do bem)
export type Payment =
  { readonly kind: 'full' } | { readonly kind: 'down'; readonly percent: number };

// Plano das metas que não são viagem (carro, imóvel, outra): o valor do bem,
// quanto precisa ter na mão para pagá-lo, os custos extras e a reserva.
export type AssetPlan = {
  // Ainda não informado quando a meta acabou de ser criada
  readonly value?: Money;
  readonly payment: Payment;
  // Custos de uma vez só além do bem (documentação, ITBI, escritura, mudança...)
  readonly extraCosts: readonly OneOffCost[];
  readonly reserve: Reserve;
  // Mês em que a pessoa quer ter batido a meta; sem ele, não há prazo
  readonly deadline?: YearMonth;
  // A pessoa já tocou em Confirmar no plano
  readonly confirmed: boolean;
};

export const defaultAssetPlan: AssetPlan = {
  payment: { kind: 'full' },
  extraCosts: [],
  reserve: { kind: 'none' },
  confirmed: false,
};

// Algo do plano já foi preenchido? Vale também pagar com entrada, mesmo sem o valor do bem
export function assetPlanFilled(plan: AssetPlan): boolean {
  return (
    plan.value !== undefined ||
    plan.payment.kind === 'down' ||
    plan.extraCosts.length > 0 ||
    plan.reserve.kind !== 'none' ||
    plan.deadline !== undefined
  );
}

// Um plano para cada tipo de bem: carro, imóvel e outra guardam os seus valores separados
export type AssetPlans = Readonly<Record<AssetGoalType, AssetPlan>>;

export const defaultAssetPlans: AssetPlans = {
  car: defaultAssetPlan,
  property: defaultAssetPlan,
  other: defaultAssetPlan,
};

export function withAssetValue(plan: AssetPlan, value: Money | undefined): AssetPlan {
  if (value === undefined) {
    const { value: _removed, ...rest } = plan;
    return rest;
  }
  if (value.cents <= 0) {
    throw new DomainError('O valor precisa ser maior que zero.');
  }
  return { ...plan, value };
}

// Sem mês, tira o prazo do plano
export function withAssetDeadline(plan: AssetPlan, month: YearMonth | undefined): AssetPlan {
  if (month === undefined) {
    const { deadline: _removed, ...rest } = plan;
    return rest;
  }
  if (!isYearMonth(month)) {
    throw new DomainError('Mês do prazo inválido.');
  }
  return { ...plan, deadline: month };
}

export function withPayment(plan: AssetPlan, payment: Payment): AssetPlan {
  if (payment.kind === 'down') {
    if (!Number.isFinite(payment.percent) || payment.percent <= 0 || payment.percent > 100) {
      throw new DomainError('A entrada deve ficar entre 0% e 100%.');
    }
  }
  return { ...plan, payment };
}

export type AssetGoal = {
  // O que precisa ter na mão para pagar o bem (o valor todo, ou só a entrada)
  readonly assetCost: Totals;
  readonly extraCosts: Totals;
  readonly reserve: Totals;
  // Quanto precisa juntar: tudo acima somado
  readonly total: Totals;
};

export function assetGoal(plan: AssetPlan): AssetGoal {
  let assetCost = emptyTotals;
  if (plan.value) {
    const cents =
      plan.payment.kind === 'down'
        ? Math.round((plan.value.cents * plan.payment.percent) / 100)
        : plan.value.cents;
    assetCost = addToTotals(emptyTotals, { cents, currency: plan.value.currency });
  }
  const extraCosts = sumMoney(plan.extraCosts.map((cost) => cost.amount));
  const subtotal = combineTotals(assetCost, extraCosts);
  const reserve = reserveTotals(plan.reserve, subtotal);

  return { assetCost, extraCosts, reserve, total: combineTotals(subtotal, reserve) };
}

export function parseAssetPlan(raw: unknown): AssetPlan {
  if (!isRecord(raw)) {
    return defaultAssetPlan;
  }
  let plan: AssetPlan = {
    ...defaultAssetPlan,
    extraCosts: readArray(raw.extraCosts, 'extraCosts').map(parseOneOffCost),
  };
  if (raw.value !== undefined) {
    plan = withAssetValue(plan, readMoney(raw.value, 'value'));
  }
  plan = withPayment(plan, parsePayment(raw.payment));
  plan = withReserve(plan, parseReserve(raw.reserve));
  if (raw.deadline !== undefined) {
    plan = withAssetDeadline(plan, readString(raw.deadline, 'deadline'));
  }
  return { ...plan, confirmed: readConfirmed(raw.confirmed, assetPlanFilled(plan)) };
}

// Lê os planos dos bens. Até a versão 5 havia um plano só (`asset`), dividido por carro, imóvel
// e outra: ele é copiado para os três, então nada muda até a pessoa mexer em um deles.
export function parseAssetPlans(raw: unknown, sharedPlan: unknown): AssetPlans {
  if (!isRecord(raw)) {
    const shared = parseAssetPlan(sharedPlan);
    return { car: shared, property: shared, other: shared };
  }
  return {
    car: parseAssetPlan(raw.car),
    property: parseAssetPlan(raw.property),
    other: parseAssetPlan(raw.other),
  };
}

function parsePayment(raw: unknown): Payment {
  if (isRecord(raw) && raw.kind === 'down') {
    return { kind: 'down', percent: readNumber(raw.percent, 'payment.percent') };
  }
  return { kind: 'full' };
}
