import { DomainError } from '../../shared/domain-error';
import { type IsoDate, isIsoDate, isYearMonth, type YearMonth } from '../../shared/iso-date';
import type { Money } from '../../shared/money';
import { isRecord, readArray, readMoney, readNumber, readString } from '../../shared/parse';
import { readConfirmed } from '../goal/plan-confirmation';

export const MAX_TRIP_MONTHS = 60;

// Valor de um gasto mensal a partir de um mês da viagem (1 = primeiro mês em Bragança)
export type CostVersion = {
  readonly fromMonth: number;
  readonly amount: Money;
};

// Gasto que se repete todo mês na viagem (aluguel, comida...). É uma estimativa, não um lançamento.
export type TripCost = {
  readonly id: string;
  readonly name: string;
  // Do mais antigo para o mais novo; editar "a partir do mês X" acrescenta uma versão
  readonly versions: readonly CostVersion[];
  readonly startMonth: number;
  readonly endMonth?: number;
};

// Gasto que acontece uma vez (passagem, caução do aluguel, seguro, documentos)
export type OneOffCost = {
  readonly id: string;
  readonly name: string;
  readonly amount: Money;
};

// Reserva de emergência somada à meta: nenhuma, um valor fixo ou um percentual do total
export type Reserve =
  | { readonly kind: 'none' }
  | { readonly kind: 'fixed'; readonly amount: Money }
  | { readonly kind: 'percent'; readonly percent: number };

export type TripPlan = {
  // Para onde vai (ex.: "Bragança"); aparece nos textos da viagem
  readonly destination?: string;
  // Quantos meses de estadia
  readonly months: number;
  // Mês da ida (opcional): só serve para mostrar os meses com nome
  readonly departureMonth?: YearMonth;
  readonly monthlyCosts: readonly TripCost[];
  readonly oneOffCosts: readonly OneOffCost[];
  readonly reserve: Reserve;
  // A pessoa já tocou em Confirmar no plano
  readonly confirmed: boolean;
  // Dia em que a viagem foi levada para o controle do mês; daí em diante o plano é só para leitura
  readonly startedAt?: IsoDate;
};

export const defaultTripPlan: TripPlan = {
  months: 6,
  monthlyCosts: [],
  oneOffCosts: [],
  reserve: { kind: 'none' },
  confirmed: false,
};

// Algo do plano já foi preenchido? Vale também o que não muda o valor da meta (destino, mês da ida)
export function tripPlanFilled(plan: TripPlan): boolean {
  return (
    plan.destination !== undefined ||
    plan.departureMonth !== undefined ||
    plan.monthlyCosts.length > 0 ||
    plan.oneOffCosts.length > 0 ||
    plan.reserve.kind !== 'none'
  );
}

function assertMonthIndex(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 1 || value > MAX_TRIP_MONTHS) {
    throw new DomainError(`${label} deve ser um mês entre 1 e ${MAX_TRIP_MONTHS}.`);
  }
}

function assertPositive(amount: Money): void {
  if (amount.cents <= 0) {
    throw new DomainError('O valor precisa ser maior que zero.');
  }
}

function requiredName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new DomainError('Dê um nome para o gasto.');
  }
  return trimmed;
}

export function withMonths(plan: TripPlan, months: number): TripPlan {
  if (!Number.isInteger(months) || months < 1 || months > MAX_TRIP_MONTHS) {
    throw new DomainError(`A estadia deve ter de 1 a ${MAX_TRIP_MONTHS} meses.`);
  }
  return { ...plan, months };
}

export function withDepartureMonth(plan: TripPlan, month: YearMonth | undefined): TripPlan {
  if (month === undefined) {
    const { departureMonth: _removed, ...rest } = plan;
    return rest;
  }
  if (!isYearMonth(month)) {
    throw new DomainError('Mês da ida inválido.');
  }
  return { ...plan, departureMonth: month };
}

export const MAX_DESTINATION_LENGTH = 40;

// Texto em branco tira o destino; os textos voltam a falar só em "viagem"
export function withDestination(plan: TripPlan, destination: string | undefined): TripPlan {
  const text = destination?.trim() ?? '';
  if (!text) {
    const { destination: _removed, ...rest } = plan;
    return rest;
  }
  if (text.length > MAX_DESTINATION_LENGTH) {
    throw new DomainError(`O destino pode ter até ${MAX_DESTINATION_LENGTH} letras.`);
  }
  return { ...plan, destination: text };
}

// Serve para qualquer plano com reserva (viagem ou bem), por isso é genérico
export function withReserve<T extends { readonly reserve: Reserve }>(plan: T, reserve: Reserve): T {
  if (reserve.kind === 'fixed') {
    assertPositive(reserve.amount);
  }
  if (reserve.kind === 'percent') {
    if (!Number.isFinite(reserve.percent) || reserve.percent <= 0 || reserve.percent > 100) {
      throw new DomainError('A reserva deve ficar entre 0% e 100%.');
    }
  }
  return { ...plan, reserve };
}

export type TripCostInput = {
  id: string;
  name: string;
  amount: Money;
  startMonth?: number;
  endMonth?: number;
};

export function createTripCost(input: TripCostInput): TripCost {
  if (!input.id) {
    throw new DomainError('O gasto precisa de um identificador.');
  }
  const startMonth = input.startMonth ?? 1;
  assertMonthIndex(startMonth, 'O início');
  if (input.endMonth !== undefined) {
    assertMonthIndex(input.endMonth, 'O fim');
    if (input.endMonth < startMonth) {
      throw new DomainError('O último mês não pode ser antes do primeiro.');
    }
  }
  assertPositive(input.amount);
  return {
    id: input.id,
    name: requiredName(input.name),
    versions: [{ fromMonth: startMonth, amount: input.amount }],
    startMonth,
    ...(input.endMonth !== undefined ? { endMonth: input.endMonth } : {}),
  };
}

// Muda o nome e os meses do gasto sem mexer nos valores já definidos
export function renameTripCost(
  cost: TripCost,
  changes: { name: string; startMonth: number; endMonth?: number },
): TripCost {
  const updated = createTripCost({
    id: cost.id,
    name: changes.name,
    amount: cost.versions[0].amount,
    startMonth: changes.startMonth,
    endMonth: changes.endMonth,
  });
  return { ...updated, versions: cost.versions };
}

// "Mudar o valor a partir do mês X": os meses antes de X continuam como estavam,
// e de X em diante vale o valor novo (inclusive depois de mudanças futuras que já existiam).
export function changeCostFrom(cost: TripCost, fromMonth: number, amount: Money): TripCost {
  assertMonthIndex(fromMonth, 'O mês da mudança');
  assertPositive(amount);
  const kept = cost.versions.filter((version) => version.fromMonth < fromMonth);
  return { ...cost, versions: [...kept, { fromMonth, amount }] };
}

// Quanto o gasto custa num mês da viagem (indefinido fora do período dele)
export function costForMonth(cost: TripCost, month: number): Money | undefined {
  if (month < cost.startMonth || (cost.endMonth !== undefined && month > cost.endMonth)) {
    return undefined;
  }
  let current: Money | undefined;
  for (const version of cost.versions) {
    if (version.fromMonth <= month) {
      current = version.amount;
    }
  }
  // Antes da primeira versão vale o valor inicial
  return current ?? cost.versions[0]?.amount;
}

export function createOneOffCost(input: { id: string; name: string; amount: Money }): OneOffCost {
  if (!input.id) {
    throw new DomainError('O gasto precisa de um identificador.');
  }
  assertPositive(input.amount);
  return { id: input.id, name: requiredName(input.name), amount: input.amount };
}

export function parseTripPlan(raw: unknown): TripPlan {
  if (!isRecord(raw)) {
    return defaultTripPlan;
  }
  let plan: TripPlan = {
    ...defaultTripPlan,
    monthlyCosts: readArray(raw.monthlyCosts, 'monthlyCosts').map(parseTripCost),
    oneOffCosts: readArray(raw.oneOffCosts, 'oneOffCosts').map(parseOneOffCost),
  };
  if (raw.months !== undefined) {
    plan = withMonths(plan, readNumber(raw.months, 'months'));
  }
  if (typeof raw.departureMonth === 'string') {
    plan = withDepartureMonth(plan, raw.departureMonth);
  }
  if (typeof raw.destination === 'string') {
    plan = withDestination(plan, raw.destination.slice(0, MAX_DESTINATION_LENGTH));
  }
  plan = withReserve(plan, parseReserve(raw.reserve));
  return {
    ...plan,
    confirmed: readConfirmed(raw.confirmed, tripPlanFilled(plan)),
    ...(isIsoDate(raw.startedAt) ? { startedAt: raw.startedAt } : {}),
  };
}

export function parseOneOffCost(raw: unknown): OneOffCost {
  if (!isRecord(raw)) {
    throw new DomainError('Gasto único inválido.');
  }
  return createOneOffCost({
    id: readString(raw.id, 'id'),
    name: readString(raw.name, 'name'),
    amount: readMoney(raw.amount, 'amount'),
  });
}

function parseTripCost(raw: unknown): TripCost {
  if (!isRecord(raw)) {
    throw new DomainError('Gasto mensal inválido.');
  }
  const versions = readArray(raw.versions, 'versions').map((item) => {
    if (!isRecord(item)) {
      throw new DomainError('Valor de gasto mensal inválido.');
    }
    return {
      fromMonth: readNumber(item.fromMonth, 'fromMonth'),
      amount: readMoney(item.amount, 'amount'),
    };
  });
  if (versions.length === 0) {
    throw new DomainError('Gasto mensal sem valor.');
  }
  const base = createTripCost({
    id: readString(raw.id, 'id'),
    name: readString(raw.name, 'name'),
    amount: versions[0].amount,
    startMonth: raw.startMonth === undefined ? 1 : readNumber(raw.startMonth, 'startMonth'),
    endMonth: raw.endMonth === undefined ? undefined : readNumber(raw.endMonth, 'endMonth'),
  });
  // Reaplica as mudanças em ordem, validando cada uma como se tivesse sido feita agora
  let cost: TripCost = { ...base, versions: [versions[0]] };
  for (const version of versions.slice(1)) {
    cost = changeCostFrom(cost, version.fromMonth, version.amount);
  }
  return cost;
}

export function parseReserve(raw: unknown): Reserve {
  if (!isRecord(raw)) {
    return { kind: 'none' };
  }
  if (raw.kind === 'fixed') {
    return { kind: 'fixed', amount: readMoney(raw.amount, 'reserve.amount') };
  }
  if (raw.kind === 'percent') {
    return { kind: 'percent', percent: readNumber(raw.percent, 'reserve.percent') };
  }
  return { kind: 'none' };
}
