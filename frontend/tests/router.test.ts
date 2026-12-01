import { describe, expect, it } from 'vitest';
import { hashFor, navigate, route, routeFromHash } from '../src/router';

describe('router', () => {
  it('maps each hash to its page', () => {
    expect(routeFromHash('#/mes')).toBe('month');
    expect(routeFromHash('#/viagem')).toBe('trip');
    expect(routeFromHash('#/ajustes')).toBe('settings');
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
});
