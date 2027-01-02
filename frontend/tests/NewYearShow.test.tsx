import {
  type AppData,
  emptyAppData,
  MemoryStore,
  money,
  withAssetValue,
} from '@financ-trip/backend';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { NewYearShow } from '../src/components/NewYearShow';
import { startFireworks } from '../src/fireworks';
import {
  enterYear,
  lastYearEntered,
  newYearDay,
  newYearShow,
  setNewYearWanted,
} from '../src/newYear';
import { navigate } from '../src/router';
import { deviceStore } from '../src/state/services';
import { saveTransaction, updateAsset, updateData } from '../src/state/store';
import { startWithGoal } from './goals';

const reduceMotion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches: reduce }) as MediaQueryList);

// Meta de R$ 1.000 com R$ 420 guardados
function goalAt42(data: Partial<AppData> = {}): void {
  const id = startWithGoal('car', data);
  updateAsset((plan) => withAssetValue(plan, money(100000, 'BRL')));
  saveTransaction({
    id: 's1',
    kind: 'saving',
    amount: money(42000, 'BRL'),
    date: '2026-12-10',
    goalId: id,
  });
}

beforeEach(() => {
  // O jsdom não tem canvas: a tela segue sem os fogos
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  setNewYearWanted(true);
  enterYear(2026);
  newYearDay.value = '2027-01-01';
});

afterEach(() => {
  act(() => cleanup());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.style.overflow = '';
});

describe('when the turn of the year shows', () => {
  it('waits for January and is available until the 31st', () => {
    newYearDay.value = '2026-12-31';
    expect(newYearShow.value).toBeUndefined();
    newYearDay.value = '2027-01-01';
    expect(newYearShow.value).toBe(2027);
    newYearDay.value = '2027-01-31';
    expect(newYearShow.value).toBe(2027);
    newYearDay.value = '2027-02-01';
    expect(newYearShow.value).toBeUndefined();
  });

  it('shows once a year', () => {
    enterYear(2027);
    expect(newYearShow.value).toBeUndefined();
    expect(lastYearEntered(deviceStore, true, '2027-01-05')).toBe(2027);

    newYearDay.value = '2028-01-01';
    expect(newYearShow.value).toBe(2028);
  });

  it('respects whoever turned the party off', () => {
    setNewYearWanted(false);
    expect(newYearShow.value).toBeUndefined();
  });

  it('counts whoever opens the app for the first time as already in the year', () => {
    const fresh = new MemoryStore();
    expect(lastYearEntered(fresh, false, '2027-01-05')).toBe(2027);
    expect(lastYearEntered(fresh, true, '2027-01-06')).toBe(2027);

    expect(lastYearEntered(new MemoryStore(), true, '2027-01-05')).toBe(0);
  });
});

describe('the turn of the year on screen', () => {
  it('fills the ring, then greets with the progress of the main goal', () => {
    vi.useFakeTimers();
    reduceMotion(false);
    goalAt42();
    const onClose = vi.fn();
    render(<NewYearShow year={2027} onClose={onClose} />);

    expect(screen.getByRole('dialog', { name: 'Virada para 2027' })).toBeTruthy();
    act(() => void vi.advanceTimersByTime(2200));
    expect(screen.getByRole('img', { name: '42% da meta' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();

    act(() => void vi.advanceTimersByTime(1500));
    expect(screen.getByRole('status').textContent).toBe(
      'Você entra em 2027 com 42% do carro. Feliz ano novo!',
    );
    expect(screen.queryByRole('button', { name: 'Pular' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Começar 2027' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('can be skipped from the start, also with Esc', () => {
    reduceMotion(false);
    goalAt42();
    const onClose = vi.fn();
    render(<NewYearShow year={2027} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Pular' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('goes straight to the greeting with reduced motion', () => {
    reduceMotion(true);
    goalAt42();
    render(<NewYearShow year={2027} onClose={() => undefined} />);

    expect(screen.getByRole('status').textContent).toContain('42% do carro');
  });

  it('greets without a number when there is no progress to celebrate', () => {
    reduceMotion(true);
    updateData(() => emptyAppData());
    render(<NewYearShow year={2027} onClose={() => undefined} />);

    expect(screen.getByRole('status').textContent).toBe(
      'Que 2027 tire as suas metas do papel. Feliz ano novo!',
    );
  });

  it('comes before the update letter and does not come back', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    reduceMotion(true);
    goalAt42();
    navigate('summary');
    render(<App />);

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Começar 2027' }));

    expect(screen.queryByRole('dialog', { name: 'Virada para 2027' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Ciente' })).toBeTruthy();
    expect(newYearShow.value).toBeUndefined();
  });
});

describe('fireworks', () => {
  it('draws while there are sparks in the air and then rests', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    const stroke = vi.fn();
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue({
      scale: vi.fn(),
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke,
    } as never);

    const sky = startFireworks(document.createElement('canvas'));
    expect(frames).toHaveLength(0);
    sky.burst(0.5, 0.5, 10);

    // A faísca mais lenta apaga em 2 segundos; cada quadro anda no máximo 50 ms
    let now = performance.now();
    let drawn = 0;
    while (frames.length > 0 && drawn < 100) {
      now += 50;
      frames.shift()!(now);
      drawn++;
    }
    expect(stroke.mock.calls.length).toBeGreaterThanOrEqual(10);
    expect(drawn).toBeLessThan(50);
  });
});
