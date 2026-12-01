import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { navigate } from '../src/router';

describe('App', () => {
  beforeEach(() => {
    navigate('summary');
    // Sem rede nos testes: a busca da cotação falha de propósito
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
  });

  // Sem os globais do Vitest a limpeza automática não roda; desmonta a tela entre os testes
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('opens on the summary with the MetaTrip brand', () => {
    render(<App />);

    expect(screen.getByText('MetaTrip')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Resumo' })).toBeTruthy();
  });

  it('switches pages from the tab bar and marks the active tab', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('link', { name: 'Viagem' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Viagem' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Viagem' }).getAttribute('aria-current')).toBe('page');
  });

  it('switches the display currency with the € / R$ toggle', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('radio', { name: 'Euros' }));

    expect(screen.getByRole('radio', { name: 'Euros' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'Reais' }).getAttribute('aria-checked')).toBe('false');
  });
});
