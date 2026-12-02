import { describe, expect, it } from 'vitest';
import {
  defaultGoal,
  GOAL_TYPES,
  isGoalType,
  parseGoal,
  withGoalType,
} from '../../../src/features/goal/goal';
import { DomainError } from '../../../src/shared/domain-error';

describe('goal', () => {
  it('has the four goal types', () => {
    expect(GOAL_TYPES).toEqual(['trip', 'car', 'property', 'other']);
  });

  it('starts as a trip, which is what everyone planned before goal types existed', () => {
    expect(defaultGoal).toEqual({ type: 'trip' });
  });

  it('recognizes only valid types', () => {
    expect(isGoalType('car')).toBe(true);
    expect(isGoalType('boat')).toBe(false);
    expect(isGoalType(undefined)).toBe(false);
  });

  it('changes the type', () => {
    expect(withGoalType(defaultGoal, 'property')).toEqual({ type: 'property' });
  });

  it('rejects an unknown type when changing', () => {
    expect(() => withGoalType(defaultGoal, 'boat' as never)).toThrow(DomainError);
  });
});

describe('parseGoal', () => {
  it('falls back to a trip when there is no goal (data saved by the first version)', () => {
    expect(parseGoal(undefined)).toEqual({ type: 'trip' });
    expect(parseGoal({})).toEqual({ type: 'trip' });
  });

  it('reads a stored type', () => {
    expect(parseGoal({ type: 'car' })).toEqual({ type: 'car' });
  });

  it('rejects an unknown type instead of silently changing it', () => {
    expect(() => parseGoal({ type: 'boat' })).toThrow(DomainError);
  });
});
