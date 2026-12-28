import {
  createOneOffCost,
  defaultTripPlan,
  money,
  withAssetValue,
  yearMonthOf,
} from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IconBadgeCard } from '../src/components/IconBadgeCard';
import { badgeValue, updateIconBadge } from '../src/iconBadge';
import { navigate } from '../src/router';
import {
  beginTrip,
  createNewGoal,
  rateState,
  saveTransaction,
  setMainGoal,
  today,
  updateAsset,
} from '../src/state/store';
import { startWithGoal } from './goals';

const setAppBadge = vi.fn(() => Promise.resolve());
const clearAppBadge = vi.fn(() => Promise.resolve());

const save = (goalId: string, cents: number) =>
  saveTransaction({
    id: `s-${goalId}`,
    kind: 'saving',
    amount: money(cents, 'BRL'),
    date: today(),
    goalId,
  });

function tripWithCost(currency: 'BRL' | 'EUR'): string {
  return startWithGoal('trip', {
    trip: {
      ...defaultTripPlan,
      departureMonth: yearMonthOf(today()),
      oneOffCosts: [
        createOneOffCost({ id: 'o1', name: 'Passagem', amount: money(100000, currency) }),
      ],
    },
  });
}

beforeEach(() => {
  rateState.value = { loading: false };
  Object.assign(navigator, { setAppBadge, clearAppBadge });
});

afterEach(() => {
  cleanup();
  navigate('summary');
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  for (const key of ['setAppBadge', 'clearAppBadge', 'standalone']) {
    delete (navigator as unknown as Record<string, unknown>)[key];
  }
});

describe('icon badge value', () => {
  it('is the percentage of the main goal, whatever goal is open', () => {
    const car = startWithGoal('car');
    updateAsset((plan) => withAssetValue(plan, money(100000, 'BRL')));
    save(car, 33400);
    const other = createNewGoal({ type: 'property' });
    navigate('goals', other);
    expect(badgeValue.value).toBe(33);

    setMainGoal(other);
    expect(badgeValue.value).toBe('none');
  });

  it('shows nothing without a goal or after the trip started', () => {
    const trip = tripWithCost('BRL');
    save(trip, 50000);
    expect(badgeValue.value).toBe(50);
    beginTrip({ keptIncomeIds: [], oneOffIds: [] });
    expect(badgeValue.value).toBe('none');
  });

  it('is unknown while the rate is missing', () => {
    save(tripWithCost('EUR'), 50000);
    expect(badgeValue.value).toBeUndefined();
  });
});

describe('icon badge on the device', () => {
  it('sets, clears, and leaves the number alone while it is unknown', async () => {
    await updateIconBadge(undefined);
    expect(setAppBadge).not.toHaveBeenCalled();
    await updateIconBadge(42);
    expect(setAppBadge).toHaveBeenCalledWith(42);
    await updateIconBadge('none');
    expect(clearAppBadge).toHaveBeenCalledOnce();
  });

  it('does not break where it is not supported or allowed', async () => {
    setAppBadge.mockRejectedValueOnce(new Error('NotAllowedError'));
    await expect(updateIconBadge(10)).resolves.toBeUndefined();
    delete (navigator as unknown as Record<string, unknown>).setAppBadge;
    await expect(updateIconBadge(10)).resolves.toBeUndefined();
  });

  it('asks for the permission only on an installed iPhone app', async () => {
    const requestPermission = vi.fn(() => Promise.resolve('granted'));
    vi.stubGlobal('Notification', { permission: 'default', requestPermission });
    const elsewhere = render(<IconBadgeCard />);
    expect(elsewhere.container.textContent).toBe('');
    elsewhere.unmount();

    Object.assign(navigator, { standalone: true });
    save(tripWithCost('BRL'), 25000);
    render(<IconBadgeCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar o % no ícone' }));

    await waitFor(() => expect(screen.getByText(/atualizado sempre que você abre/)).toBeTruthy());
    expect(setAppBadge).toHaveBeenCalledWith(25);
  });

  it('explains how to allow it after a no', () => {
    vi.stubGlobal('Notification', { permission: 'denied' });
    Object.assign(navigator, { standalone: true });
    render(<IconBadgeCard />);
    expect(screen.getByText(/Ajustes do iPhone, Notificações, MetaTrip/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
