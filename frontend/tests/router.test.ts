import { describe, expect, it } from 'vitest';
import { goalIdFromHash, hashFor, navigate, openGoalId, route, routeFromHash } from '../src/router';

describe('router', () => {
  it('maps each hash to its page', () => {
    expect(routeFromHash('#/mes')).toBe('month');
    expect(routeFromHash('#/metas')).toBe('goals');
    expect(routeFromHash('#/ajustes')).toBe('settings');
  });

  it('opens a goal by its id, and keeps the old address of the goal tab working', () => {
    expect(routeFromHash('#/metas/abc')).toBe('goals');
    expect(goalIdFromHash('#/metas/abc')).toBe('abc');
    expect(goalIdFromHash('#/metas')).toBeUndefined();
    expect(routeFromHash('#/viagem')).toBe('goals');
  });

  it('falls back to the summary for an empty or unknown hash', () => {
    expect(routeFromHash('')).toBe('summary');
    expect(routeFromHash('#/qualquer')).toBe('summary');
  });

  it('updates the route and the address when navigating', () => {
    navigate('month');

    expect(route.value).toBe('month');
    expect(window.location.hash).toBe(hashFor('month'));
  });

  it('opens a goal and goes back to the list', () => {
    navigate('goals', 'abc');
    expect(window.location.hash).toBe('#/metas/abc');
    expect(openGoalId.value).toBe('abc');

    navigate('goals');
    expect(window.location.hash).toBe('#/metas');
    expect(openGoalId.value).toBeUndefined();
  });
});
