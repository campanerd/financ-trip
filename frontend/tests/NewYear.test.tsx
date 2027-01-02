import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NewYearCard } from '../src/components/NewYearCard';
import { NewYearThemeCard } from '../src/components/NewYearThemeCard';
import { newYearDay, newYearSeasonOn, newYearWanted, setNewYearWanted } from '../src/newYear';
import { deviceStore } from '../src/state/services';
import { followGoalTheme, partyStatusBarColor, statusBarColors } from '../src/theme';
import { startWithGoal } from './goals';

beforeEach(() => {
  setNewYearWanted(true);
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('new year season', () => {
  it('counts the days from December 29 and greets until January 6', () => {
    expect(newYearSeasonOn('2026-12-28')).toBeUndefined();
    expect(newYearSeasonOn('2026-12-29')).toEqual({ stage: 'countdown', days: 3, year: 2027 });
    expect(newYearSeasonOn('2026-12-31')).toEqual({ stage: 'countdown', days: 1, year: 2027 });
    expect(newYearSeasonOn('2027-01-01')).toEqual({ stage: 'arrived', year: 2027 });
    expect(newYearSeasonOn('2027-01-06')).toEqual({ stage: 'arrived', year: 2027 });
    expect(newYearSeasonOn('2027-01-07')).toBeUndefined();
  });

  it('comes back every year', () => {
    expect(newYearSeasonOn('2027-12-30')).toEqual({ stage: 'countdown', days: 2, year: 2028 });
  });
});

describe('new year card', () => {
  const cardOn = (date: string) => {
    newYearDay.value = date;
    return render(<NewYearCard />).container.textContent;
  };

  it('counts down and then greets the new year', () => {
    expect(cardOn('2026-12-30')).toContain('Faltam 2 dias para 2027');
    cleanup();
    expect(cardOn('2026-12-31')).toContain('Falta 1 dia para 2027');
    cleanup();
    expect(cardOn('2027-01-01')).toContain('Feliz 2027!');
  });

  it('is not there out of season', () => {
    expect(cardOn('2027-01-07')).toBe('');
  });
});

describe('new year theme', () => {
  let stop: () => void;
  let bar: HTMLMetaElement;

  beforeEach(() => {
    newYearDay.value = '2027-01-02';
    startWithGoal('car');
    bar = document.createElement('meta');
    bar.name = 'theme-color';
    bar.media = '(prefers-color-scheme: light)';
    document.head.append(bar);
    stop = followGoalTheme();
  });

  afterEach(() => {
    stop();
    bar.remove();
    delete document.documentElement.dataset.goal;
    delete document.documentElement.dataset.season;
  });

  it('dresses the app in season and leaves by itself', () => {
    expect(document.documentElement.dataset.season).toBe('new-year');
    expect(bar.content).toBe(partyStatusBarColor);

    newYearDay.value = '2027-01-07';

    expect(document.documentElement.dataset.season).toBeUndefined();
    expect(bar.content).toBe(statusBarColors.car.light);
  });

  it('can be turned off and on in the settings, and the choice is kept', () => {
    render(
      <>
        <NewYearThemeCard />
        <NewYearCard />
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Desligado' }));

    expect(document.documentElement.dataset.season).toBeUndefined();
    expect(screen.queryByText(/Feliz/)).toBeNull();
    expect(newYearWanted(deviceStore)).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Ligado' }));

    expect(document.documentElement.dataset.season).toBe('new-year');
    expect(newYearWanted(deviceStore)).toBe(true);
  });

  it('offers the option only in season', () => {
    newYearDay.value = '2027-02-01';
    render(<NewYearThemeCard />);

    expect(screen.queryByRole('group')).toBeNull();
  });
});
