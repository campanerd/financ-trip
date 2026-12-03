import { DomainError } from '../../shared/domain-error';
import { isRecord } from '../../shared/parse';

// Tipos de meta que são um bem (com valor, entrada e custos extras): todos menos a viagem
export const ASSET_GOAL_TYPES = ['car', 'property', 'other'] as const;

export type AssetGoalType = (typeof ASSET_GOAL_TYPES)[number];

// Para que serve o dinheiro guardado. Uma meta por vez.
export const GOAL_TYPES = ['trip', ...ASSET_GOAL_TYPES] as const;

export type GoalType = (typeof GOAL_TYPES)[number];

export type Goal = {
  // Vazio enquanto a pessoa ainda não escolheu para que está juntando dinheiro
  readonly type?: GoalType;
};

// Meta nova: sem tipo, até a pessoa escolher
export const defaultGoal: Goal = {};

// Quem já usava o app antes da escolha do tipo existir estava planejando uma viagem
export const legacyGoal: Goal = { type: 'trip' };

export function isGoalType(value: unknown): value is GoalType {
  return typeof value === 'string' && (GOAL_TYPES as readonly string[]).includes(value);
}

export function withGoalType(goal: Goal, type: GoalType): Goal {
  if (!isGoalType(type)) {
    throw new DomainError('Tipo de meta inválido.');
  }
  return { ...goal, type };
}

// `whenMissing`: a meta usada quando os dados não dizem o tipo
export function parseGoal(raw: unknown, whenMissing: Goal = defaultGoal): Goal {
  if (!isRecord(raw) || raw.type === undefined) {
    return whenMissing;
  }
  if (!isGoalType(raw.type)) {
    throw new DomainError('Tipo de meta inválido.');
  }
  return { type: raw.type };
}
