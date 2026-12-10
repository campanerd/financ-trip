import { describe, expect, it } from 'vitest';
import { defaultAssetPlan, withAssetValue } from '../../../src/features/goal/asset-plan';
import {
  addGoal,
  availableGoalTypes,
  createGoal,
  GOAL_TYPES,
  type Goal,
  isGoalType,
  mainGoalOf,
  MAX_GOAL_NAME_LENGTH,
  parseGoals,
  removeGoal,
  renameGoal,
  updateGoalPlan,
} from '../../../src/features/goal/goal';
import { DomainError } from '../../../src/shared/domain-error';
import { money } from '../../../src/shared/money';

const trip = createGoal({ id: 'a', type: 'trip' });
const car = createGoal({ id: 'b', type: 'car' });
const party = createGoal({ id: 'c', type: 'other', name: 'Fim de ano' });

describe('goal', () => {
  it('has the four goal types', () => {
    expect(GOAL_TYPES).toEqual(['trip', 'car', 'property', 'other']);
  });

  it('recognizes only valid types', () => {
    expect(isGoalType('car')).toBe(true);
    expect(isGoalType('boat')).toBe(false);
    expect(isGoalType(undefined)).toBe(false);
  });

  it('creates a trip without a plan of its own, and the others with an empty plan', () => {
    expect(trip).toEqual({ id: 'a', type: 'trip' });
    expect(car).toEqual({ id: 'b', type: 'car', plan: defaultAssetPlan });
  });

  it('asks a name for a free goal, and trims it', () => {
    expect(createGoal({ id: 'x', type: 'other', name: '  Reserva  ' })).toMatchObject({
      name: 'Reserva',
    });
    expect(() => createGoal({ id: 'x', type: 'other', name: '  ' })).toThrow(DomainError);
    expect(() =>
      createGoal({ id: 'x', type: 'other', name: 'a'.repeat(MAX_GOAL_NAME_LENGTH + 1) }),
    ).toThrow(DomainError);
  });

  it('rejects an unknown type or a missing id', () => {
    expect(() => createGoal({ id: 'x', type: 'boat' as never })).toThrow(DomainError);
    expect(() => createGoal({ id: '', type: 'car' })).toThrow(DomainError);
  });
});

describe('goals list', () => {
  it('has at most one trip, one car and one property, and any number of free goals', () => {
    const goals = [trip, car, party];

    expect(availableGoalTypes(goals)).toEqual(['property', 'other']);
    expect(() => addGoal(goals, createGoal({ id: 'd', type: 'trip' }))).toThrow(DomainError);
    expect(addGoal(goals, createGoal({ id: 'd', type: 'other', name: 'Reserva' }))).toHaveLength(4);
  });

  it('rejects a repeated id', () => {
    expect(() => addGoal([trip], createGoal({ id: 'a', type: 'car' }))).toThrow(DomainError);
  });

  it('removes and renames a goal', () => {
    expect(removeGoal([trip, car], 'a')).toEqual([car]);
    expect(renameGoal([party], 'c', 'Natal')[0]).toMatchObject({ name: 'Natal' });
    expect(() => renameGoal([party], 'c', '')).toThrow(DomainError);
  });

  it('changes the plan of one goal only', () => {
    const value = money(5000000, 'BRL');
    const [changedCar, otherGoal] = updateGoalPlan([car, party], 'b', (plan) =>
      withAssetValue(plan, value),
    ) as [Goal, Goal];

    expect(changedCar.type !== 'trip' && changedCar.plan.value).toEqual(value);
    expect(otherGoal).toBe(party);
  });

  it('uses the starred goal as the main one, or the first when there is none', () => {
    expect(mainGoalOf([trip, car], 'b')).toBe(car);
    expect(mainGoalOf([trip, car], undefined)).toBe(trip);
    expect(mainGoalOf([trip, car], 'gone')).toBe(trip);
    expect(mainGoalOf([], undefined)).toBeUndefined();
  });
});

describe('parseGoals', () => {
  it('reads each goal with its plan', () => {
    const goals = parseGoals([
      { id: 'a', type: 'trip' },
      { id: 'c', type: 'other', name: 'Fim de ano', plan: { deadline: '2026-12' } },
    ]);

    expect(goals[0]).toEqual(trip);
    expect(goals[1]).toMatchObject({ name: 'Fim de ano', plan: { deadline: '2026-12' } });
  });

  it('has no goals when none were saved', () => {
    expect(parseGoals(undefined)).toEqual([]);
  });

  it('rejects a broken goal instead of silently dropping it', () => {
    expect(() => parseGoals([{ id: 'a', type: 'boat' }])).toThrow(DomainError);
    expect(() => parseGoals([{ id: 'a', type: 'other' }])).toThrow(DomainError);
    expect(() => parseGoals('x')).toThrow(DomainError);
  });
});
