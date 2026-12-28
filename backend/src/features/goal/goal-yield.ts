import { DomainError } from '../../shared/domain-error';
import { daysBetween, type IsoDate } from '../../shared/iso-date';
import { isRecord, readNumber } from '../../shared/parse';
import { type CdiHistory, cdiPeriods, latestCdi } from '../rates/cdi';

// Quanto rende o dinheiro da caixinha: um percentual do CDI ("100% do CDI") ou uma taxa fixa ao ano.
// É sempre uma estimativa, em valor bruto (sem descontar imposto).
export type GoalYield = {
  readonly kind: 'cdi' | 'annual';
  readonly percent: number;
};

export const MAX_CDI_PERCENT = 500;
export const MAX_ANNUAL_PERCENT = 200;

export function createGoalYield(kind: GoalYield['kind'], percent: number): GoalYield {
  if (kind !== 'cdi' && kind !== 'annual') {
    throw new DomainError('Tipo de rendimento inválido.');
  }
  const max = kind === 'cdi' ? MAX_CDI_PERCENT : MAX_ANNUAL_PERCENT;
  if (!Number.isFinite(percent) || percent <= 0 || percent > max) {
    throw new DomainError(
      kind === 'cdi'
        ? `O percentual do CDI deve ficar entre 0% e ${max}%.`
        : `A taxa ao ano deve ficar entre 0% e ${max}%.`,
    );
  }
  return { kind, percent };
}

export function parseGoalYield(raw: unknown): GoalYield | undefined {
  return isRecord(raw)
    ? createGoalYield(raw.kind as GoalYield['kind'], readNumber(raw.percent, 'yield.percent'))
    : undefined;
}

// O CDI rende por dia útil: são 252 no ano
const BUSINESS_DAYS = 252;
const DAYS_IN_YEAR = 365;

// Quanto o dinheiro cresce por dia útil com um percentual do CDI
function dailyGrowth(cdiPercent: number, share: number): number {
  return 1 + ((1 + cdiPercent / 100) ** (1 / BUSINESS_DAYS) - 1) * (share / 100);
}

// Por quanto o dinheiro se multiplica de um dia a outro. Sem o CDI à mão, não dá para saber quanto
// rendeu, e o dinheiro fica como está.
export function growthBetween(
  goalYield: GoalYield | undefined,
  from: IsoDate,
  to: IsoDate,
  cdi: CdiHistory | undefined,
): number {
  if (!goalYield || from >= to) {
    return 1;
  }
  if (goalYield.kind === 'annual') {
    return (1 + goalYield.percent / 100) ** (daysBetween(from, to) / DAYS_IN_YEAR);
  }
  return cdi
    ? cdiPeriods(cdi, from, to).reduce(
        (growth, { days, percent }) =>
          growth *
          dailyGrowth(percent, goalYield.percent) ** ((days * BUSINESS_DAYS) / DAYS_IN_YEAR),
        1,
      )
    : 1;
}

// A taxa de hoje em % ao ano; undefined enquanto não há CDI
export function annualPercent(
  goalYield: GoalYield | undefined,
  cdi: CdiHistory | undefined,
): number | undefined {
  if (!goalYield) {
    return undefined;
  }
  if (goalYield.kind === 'annual') {
    return goalYield.percent;
  }
  const current = latestCdi(cdi);
  return current === undefined
    ? undefined
    : (dailyGrowth(current, goalYield.percent) ** BUSINESS_DAYS - 1) * 100;
}

// Por quanto o dinheiro se multiplica em um mês, pela taxa de hoje (1 = não rende). É o que as
// contas do futuro usam: ninguém sabe o CDI dos próximos meses.
export function monthlyGrowth(
  goalYield: GoalYield | undefined,
  cdi: CdiHistory | undefined,
): number {
  return (1 + (annualPercent(goalYield, cdi) ?? 0) / 100) ** (1 / 12);
}
