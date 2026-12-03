import { emptyAppData, MemoryStore } from '@financ-trip/backend';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { APP_VERSION } from '../src/appInfo';
import { UpdateNotice } from '../src/components/UpdateNotice';
import { navigate } from '../src/router';
import { repository } from '../src/state/services';
import {
  compareVersions,
  markNoticeSeen,
  noticeOnOpen,
  UPDATE_NOTICES,
  type UpdateNotice as Notice,
} from '../src/updateNotice';

const letter = (version: string): Notice => ({ ...UPDATE_NOTICES[0]!, version });
const notices = [letter('1.1.0'), letter('1.2.0'), letter('2.0.0')];

describe('which letter opens with the app', () => {
  it('shows the letter of the installed version to whoever already used the app', () => {
    const store = new MemoryStore();

    expect(noticeOnOpen(store, '1.2.0', true, notices)?.version).toBe('1.2.0');
  });

  it('shows no letter on a fresh install, not even later, once there is data', () => {
    const store = new MemoryStore();

    expect(noticeOnOpen(store, '1.2.0', false, notices)).toBeUndefined();
    expect(noticeOnOpen(store, '1.2.0', true, notices)).toBeUndefined();
  });

  it('shows the letter of the next version to whoever started on an earlier one', () => {
    const store = new MemoryStore();
    noticeOnOpen(store, '1.2.0', false, notices);

    expect(noticeOnOpen(store, '2.0.0', true, notices)?.version).toBe('2.0.0');
  });

  it('does not show the letter again once it was closed', () => {
    const store = new MemoryStore();
    noticeOnOpen(store, '1.2.0', true, notices);

    markNoticeSeen(store, '1.2.0');

    expect(noticeOnOpen(store, '1.2.0', true, notices)).toBeUndefined();
  });

  it('shows only the newest letter not seen yet, never one of a newer version', () => {
    const store = new MemoryStore();
    markNoticeSeen(store, '1.0.0');

    expect(noticeOnOpen(store, '1.2.0', true, notices)?.version).toBe('1.2.0');
    expect(noticeOnOpen(store, '1.5.3', true, notices)?.version).toBe('1.2.0');
  });

  it('still shows the letter after a small fix that has no letter of its own', () => {
    const store = new MemoryStore();

    expect(noticeOnOpen(store, '1.2.1', true, notices)?.version).toBe('1.2.0');
  });

  it('treats an unreadable remembered version as never seen', () => {
    const store = new MemoryStore();
    markNoticeSeen(store, 'nova');

    expect(noticeOnOpen(store, '1.2.0', true, notices)?.version).toBe('1.2.0');
  });

  it('keeps working when the device has no space left', () => {
    const store = new MemoryStore();
    store.setItem = () => {
      throw new Error('QuotaExceededError');
    };

    expect(noticeOnOpen(store, '1.2.0', false, notices)).toBeUndefined();
    expect(() => markNoticeSeen(store, '1.2.0')).not.toThrow();
  });

  it('compares versions number by number', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBe(1);
    expect(compareVersions('1.2.0', '2.0.0')).toBe(-1);
    expect(compareVersions('1.2', '1.2.0')).toBe(0);
  });
});

describe('the letter of version 1.2', () => {
  it('is the one of the installed version, signed by the CEO', () => {
    const notice = UPDATE_NOTICES.find((item) => item.version === '1.2.0');

    expect(notice?.title).toBe('Comunicado aos Usuários Pioneiros');
    expect(notice?.signature).toBe('Mrs. Campanerd');
    expect(notice?.role).toBe('CEO do MetaTrip');
    expect(compareVersions(notice!.version, APP_VERSION)).toBeLessThanOrEqual(0);
  });
});

describe('update notice on screen', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    // Dentro de act: a trava da rolagem é liberada no efeito de saída da carta
    act(() => cleanup());
    document.body.style.overflow = '';
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  const pioneer = () => repository.save(emptyAppData());

  it('opens the letter for whoever already used the app, and Ciente closes it for good', () => {
    pioneer();
    const first = render(<UpdateNotice />);

    const dialog = screen.getByRole('dialog', { name: 'Comunicado aos Usuários Pioneiros' });
    expect(dialog.textContent).toContain('Mrs. Campanerd');
    expect(dialog.querySelectorAll('li')).toHaveLength(UPDATE_NOTICES[0]!.novelties.length);
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.click(screen.getByRole('button', { name: 'Ciente' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    act(() => first.unmount());
    render(<UpdateNotice />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('counts the letter as seen when closed on the backdrop or on Esc', () => {
    pioneer();
    const first = render(<UpdateNotice />);
    fireEvent.click(document.querySelector('.sheet-backdrop')!);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => first.unmount());

    localStorage.clear();
    pioneer();
    const second = render(<UpdateNotice />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => second.unmount());

    render(<UpdateNotice />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows nothing to whoever is opening the app for the first time', () => {
    render(<UpdateNotice />);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens over the app when it starts', () => {
    navigate('summary');
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    pioneer();

    render(<App />);

    expect(screen.getByRole('dialog', { name: 'Comunicado aos Usuários Pioneiros' })).toBeTruthy();
  });
});
