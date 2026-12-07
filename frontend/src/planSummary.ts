import {
  type AssetPlan,
  type ForeignCurrency,
  format,
  type Reserve,
  type TripPlan,
} from '@financ-trip/backend';
import { currencyInfo } from './currencies';
import { formatPercent, formatShortMonth } from './format';

// Resumo de uma linha de cada plano, mostrado quando o cartão do plano está recolhido.
// Cada parte só aparece quando foi preenchida; as partes são separadas por " · ".

const SEPARATOR = ' · ';

function joinParts(parts: readonly (string | undefined)[]): string {
  return parts.filter((part): part is string => !!part).join(SEPARATOR);
}

// "reserva de 10%", "reserva de R$ 2.000,00" ou nada quando não tem reserva
export function describeReserve(reserve: Reserve): string | undefined {
  switch (reserve.kind) {
    case 'none':
      return undefined;
    case 'percent':
      return `reserva de ${formatPercent(reserve.percent)}`;
    case 'fixed':
      return `reserva de ${format(reserve.amount)}`;
  }
}

function describeMonths(months: number): string {
  return months === 1 ? '1 mês' : `${months} meses`;
}

// "Bragança · € · 6 meses · ida em fev/27 · reserva de 10%"
export function describeTripPlan(plan: TripPlan, currency: ForeignCurrency): string {
  return joinParts([
    plan.destination,
    currencyInfo[currency].symbol,
    describeMonths(plan.months),
    plan.departureMonth && `ida em ${formatShortMonth(plan.departureMonth)}`,
    describeReserve(plan.reserve),
  ]);
}

// "R$ 80.000,00 · entrada de 20% · até dez/27 · reserva de 10%"
export function describeAssetPlan(plan: AssetPlan): string {
  return joinParts([
    plan.value ? format(plan.value) : 'valor a definir',
    plan.payment.kind === 'down' ? `entrada de ${formatPercent(plan.payment.percent)}` : 'à vista',
    plan.deadline && `até ${formatShortMonth(plan.deadline)}`,
    describeReserve(plan.reserve),
  ]);
}
