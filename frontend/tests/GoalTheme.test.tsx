import { GOAL_TYPES } from '@financ-trip/backend';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { newYearDay } from '../src/newYear';
import { createNewGoal, setMainGoal } from '../src/state/store';
import { followGoalTheme, statusBarColors } from '../src/theme';
import { startWithGoal } from './goals';

const meta = (media: string) => {
  const element = document.createElement('meta');
  element.name = 'theme-color';
  element.media = media;
  document.head.append(element);
  return element;
};

describe('color of each goal type', () => {
  let stop: () => void;
  let light: HTMLMetaElement;
  let dark: HTMLMetaElement;

  beforeEach(() => {
    // Um dia fora da festa de ano novo, que tem cores próprias
    newYearDay.value = '2026-06-15';
    startWithGoal('trip');
    light = meta('(prefers-color-scheme: light)');
    dark = meta('(prefers-color-scheme: dark)');
    stop = followGoalTheme();
  });

  afterEach(() => {
    stop();
    light.remove();
    dark.remove();
    delete document.documentElement.dataset.goal;
  });

  it('starts with the colors of the trip', () => {
    expect(document.documentElement.dataset.goal).toBe('trip');
    expect(light.content).toBe(statusBarColors.trip.light);
    expect(dark.content).toBe(statusBarColors.trip.dark);
  });

  it('follows the main goal when it changes', () => {
    setMainGoal(createNewGoal({ type: 'property' }));

    expect(document.documentElement.dataset.goal).toBe('property');
    expect(light.content).toBe(statusBarColors.property.light);
    expect(dark.content).toBe(statusBarColors.property.dark);
  });

  it('gives each goal type a color of its own', () => {
    const colors = GOAL_TYPES.map((type) => statusBarColors[type].light);

    expect(new Set(colors).size).toBe(colors.length);
  });

  it('keeps the usual blue while no goal type was chosen', () => {
    expect(statusBarColors.unchosen).toEqual(statusBarColors.trip);
  });
});
