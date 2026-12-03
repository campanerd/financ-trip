import { DomainError } from '../../shared/domain-error';
import { isRecord } from '../../shared/parse';

// Tipos de meta que são um bem (com valor, entrada e custos extras): todos menos a viagem
export const ASSET_GOAL_TYPES = ['car', 'property', 'other'] as const;

export type AssetGoalType = (typeof ASSET_GOAL_TYPES)[number];

// Para que serve o dinheiro guardado. Uma meta por vez.
export const GOAL_TYPES = ['trip', ...ASSET_GOAL_TYPES] as const;

export type GoalType = (typeof GOAL_TYPES)[number];

export type Goal = {
  readonly type: GoalType;
};

// Quem já usava o app antes dos tipos de meta estava sempre planejando a viagem
export const defaultGoal: Goal = { type: 'trip' };

export function isGoalType(value: unknown): value is GoalType {
  return typeof value === 'string' && (GOAL_TYPES as readonly string[]).includes(value);
}

export function withGoalType(goal: Goal, type: GoalType): Goal {
  if (!isGoalType(type)) {
    throw new DomainError('Tipo de meta inválido.');
  }
  return { ...goal, type };
}

export function parseGoal(raw: unknown): Goal {
  if (!isRecord(raw) || raw.type === undefined) {
    return defaultGoal;
  }
  if (!isGoalType(raw.type)) {
    throw new DomainError('Tipo de meta inválido.');
  }
  return { type: raw.type };
}
