import { emptyAppData } from '@financ-trip/backend';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { selectGoalType, updateData } from '../src/state/store';
import { followGoalTheme, statusBarColors } from '../src/theme';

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
    updateData(() => emptyAppData());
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

  it('follows the goal type when it changes', () => {
    selectGoalType('property');

    expect(document.documentElement.dataset.goal).toBe('property');
    expect(light.content).toBe(statusBarColors.property.light);
    expect(dark.content).toBe(statusBarColors.property.dark);
  });

  it('gives each goal type a color of its own', () => {
    const colors = Object.values(statusBarColors).map((color) => color.light);

    expect(new Set(colors).size).toBe(colors.length);
  });
});
