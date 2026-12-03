import { describe, expect, it } from 'vitest';
import {
  defaultGoal,
  GOAL_TYPES,
  legacyGoal,
  isGoalType,
  parseGoal,
  withGoalType,
} from '../../../src/features/goal/goal';
import { DomainError } from '../../../src/shared/domain-error';

describe('goal', () => {
  it('has the four goal types', () => {
    expect(GOAL_TYPES).toEqual(['trip', 'car', 'property', 'other']);
  });

  it('starts without a type, until the person chooses one', () => {
    expect(defaultGoal).toEqual({});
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
  it('has no type when none was saved', () => {
    expect(parseGoal(undefined)).toEqual({});
    expect(parseGoal({})).toEqual({});
  });

  it('uses the given goal when none was saved (old data is a trip)', () => {
    expect(parseGoal(undefined, legacyGoal)).toEqual({ type: 'trip' });
    expect(parseGoal({ type: 'car' }, legacyGoal)).toEqual({ type: 'car' });
  });

  it('reads a stored type', () => {
    expect(parseGoal({ type: 'car' })).toEqual({ type: 'car' });
  });

  it('rejects an unknown type instead of silently changing it', () => {
    expect(() => parseGoal({ type: 'boat' })).toThrow(DomainError);
  });
});
