import { DomainError } from '../../shared/domain-error';
import { isRecord, readArray, readString } from '../../shared/parse';
import { type AssetPlan, defaultAssetPlan, parseAssetPlan } from './asset-plan';
import { parseSettledYield, type SettledYield } from './goal-balance';
import { type GoalYield, parseGoalYield } from './goal-yield';

// Tipos de meta que são um bem (com valor, entrada e custos extras): todos menos a viagem
export const ASSET_GOAL_TYPES = ['car', 'property', 'other'] as const;

export type AssetGoalType = (typeof ASSET_GOAL_TYPES)[number];

// Para que serve o dinheiro guardado. "other" é a meta livre (fim de ano, reserva...), com nome.
export const GOAL_TYPES = ['trip', ...ASSET_GOAL_TYPES] as const;

export type GoalType = (typeof GOAL_TYPES)[number];

// Tipos que têm no máximo uma meta: uma viagem, um carro, um imóvel. Metas livres, à vontade.
export const SINGLE_GOAL_TYPES: readonly GoalType[] = ['trip', 'car', 'property'];

export const MAX_GOAL_NAME_LENGTH = 40;

// O que toda caixinha pode ter, seja qual for o tipo da meta
type GoalFund = {
  readonly id: string;
  // Quanto rende; sem ela, o dinheiro fica parado
  readonly yield?: GoalYield;
  // O rendimento já apurado: por um ajuste de saldo ou por uma mudança de taxa
  readonly settled?: SettledYield;
};

// A viagem usa o plano da viagem (`AppData.trip`), que é um só
export type TripGoalItem = GoalFund & {
  readonly type: 'trip';
};

// Carro, imóvel e meta livre levam o próprio plano. Só a meta livre tem nome.
export type AssetGoalItem = GoalFund & {
  readonly type: AssetGoalType;
  readonly name?: string;
  readonly plan: AssetPlan;
};

// Uma meta da lista. Cada uma tem a sua caixinha: os "guardar" e resgates com o id dela.
export type Goal = TripGoalItem | AssetGoalItem;

export type NewGoal = {
  id: string;
  type: GoalType;
  name?: string;
};

export function isGoalType(value: unknown): value is GoalType {
  return typeof value === 'string' && (GOAL_TYPES as readonly string[]).includes(value);
}

export function isAssetGoal(goal: Goal): goal is AssetGoalItem {
  return goal.type !== 'trip';
}

function checkName(name: string | undefined): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) {
    throw new DomainError('Dê um nome para a meta.');
  }
  if (trimmed.length > MAX_GOAL_NAME_LENGTH) {
    throw new DomainError(`O nome da meta pode ter até ${MAX_GOAL_NAME_LENGTH} letras.`);
  }
  return trimmed;
}

// Meta nova, com o plano vazio
export function createGoal(input: NewGoal, plan: AssetPlan = defaultAssetPlan): Goal {
  if (!input.id) {
    throw new DomainError('A meta precisa de um identificador.');
  }
  if (!isGoalType(input.type)) {
    throw new DomainError('Tipo de meta inválido.');
  }
  if (input.type === 'trip') {
    return { id: input.id, type: 'trip' };
  }
  const goal: AssetGoalItem = { id: input.id, type: input.type, plan };
  return input.type === 'other' ? { ...goal, name: checkName(input.name) } : goal;
}

// Tipos que ainda dá para criar: os de uma meta só que ainda não existem, e sempre a meta livre
export function availableGoalTypes(goals: readonly Goal[]): GoalType[] {
  return GOAL_TYPES.filter(
    (type) => !SINGLE_GOAL_TYPES.includes(type) || !goals.some((goal) => goal.type === type),
  );
}

export function addGoal(goals: readonly Goal[], goal: Goal): Goal[] {
  if (goals.some((item) => item.id === goal.id)) {
    throw new DomainError('Já existe uma meta com esse identificador.');
  }
  if (!availableGoalTypes(goals).includes(goal.type)) {
    throw new DomainError('Já existe uma meta desse tipo.');
  }
  return [...goals, goal];
}

export function findGoal(goals: readonly Goal[], id: string | undefined): Goal | undefined {
  return id === undefined ? undefined : goals.find((goal) => goal.id === id);
}

export function removeGoal(goals: readonly Goal[], id: string): Goal[] {
  return goals.filter((goal) => goal.id !== id);
}

// Só a meta livre tem nome
export function renameGoal(goals: readonly Goal[], id: string, name: string): Goal[] {
  return goals.map((goal) =>
    goal.id === id && goal.type === 'other' ? { ...goal, name: checkName(name) } : goal,
  );
}

// Muda o plano de um bem (carro, imóvel ou meta livre), sem tocar nas outras metas
export function updateGoalPlan(
  goals: readonly Goal[],
  id: string,
  change: (plan: AssetPlan) => AssetPlan,
): Goal[] {
  return goals.map((goal) =>
    goal.id === id && isAssetGoal(goal) ? { ...goal, plan: change(goal.plan) } : goal,
  );
}

// A meta principal: a marcada com estrela. Sem marca, ou se a marcada foi excluída, a primeira.
export function mainGoalOf(
  goals: readonly Goal[],
  mainGoalId: string | undefined,
): Goal | undefined {
  return findGoal(goals, mainGoalId) ?? goals[0];
}

export function parseGoal(raw: unknown): Goal {
  if (!isRecord(raw)) {
    throw new DomainError('Meta inválida.');
  }
  const type = raw.type;
  if (!isGoalType(type)) {
    throw new DomainError('Tipo de meta inválido.');
  }
  const goal = createGoal(
    {
      id: readString(raw.id, 'id'),
      type,
      name: typeof raw.name === 'string' ? raw.name : undefined,
    },
    type === 'trip' ? undefined : parseAssetPlan(raw.plan),
  );
  const goalYield = parseGoalYield(raw.yield);
  const settled = parseSettledYield(raw.settled);
  return {
    ...goal,
    ...(goalYield ? { yield: goalYield } : {}),
    ...(settled ? { settled } : {}),
  };
}

// Lê a lista, recusando tipos repetidos (duas viagens, por exemplo)
export function parseGoals(raw: unknown): Goal[] {
  return readArray(raw ?? [], 'goals')
    .map(parseGoal)
    .reduce<Goal[]>((goals, goal) => addGoal(goals, goal), []);
}

// Até a versão 9 havia uma meta só: `goal.type` dizia o tipo e `assets` guardava um plano para
// cada tipo de bem. A meta escolhida vira a primeira da lista, com o plano do tipo dela.
// `legacyTrip`: dados de antes de a meta poder ficar sem tipo, em que sem tipo era uma viagem.
export function goalsFromSingleGoal(
  rawGoal: unknown,
  plans: Readonly<Record<AssetGoalType, AssetPlan>>,
  legacyTrip: boolean,
  id: string,
): Goal[] {
  const rawType = isRecord(rawGoal) ? rawGoal.type : undefined;
  if (rawType === undefined) {
    return legacyTrip ? [createGoal({ id, type: 'trip' })] : [];
  }
  if (!isGoalType(rawType)) {
    throw new DomainError('Tipo de meta inválido.');
  }
  if (rawType === 'trip') {
    return [createGoal({ id, type: 'trip' })];
  }
  // A meta livre precisa de nome; a antiga "Outra" não tinha
  return [createGoal({ id, type: rawType, name: 'Minha meta' }, plans[rawType])];
}
