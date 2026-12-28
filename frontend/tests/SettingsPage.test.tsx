import { emptyAppData, exportBackup, money } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsPage } from '../src/pages/SettingsPage';
import { appData, rateState, saveTransaction, today, updateData } from '../src/state/store';

const clock = () => new Date(2026, 11, 1);

describe('SettingsPage', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
    rateState.value = { loading: false };
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('saves the exchange fee as it is typed, with a comma', () => {
    render(<SettingsPage />);

    fireEvent.input(screen.getByLabelText('Taxa total da conversão (%)'), {
      target: { value: '3,5' },
    });

    expect(appData.value.settings.feePercent).toBe(3.5);
  });

  it('rejects a fee above 100%', () => {
    render(<SettingsPage />);

    fireEvent.input(screen.getByLabelText('Taxa total da conversão (%)'), {
      target: { value: '150' },
    });

    expect(screen.getByRole('alert').textContent).toContain('entre 0% e 100%');
    expect(appData.value.settings.feePercent).toBe(0);
  });

  it('downloads the backup where sharing files is not available', async () => {
    const createObjectURL = vi.fn(() => 'blob:backup');
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = vi.fn();
    render(<SettingsPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Exportar backup' }));

    expect(await screen.findByText(/Backup pronto/)).toBeTruthy();
    expect(createObjectURL).toHaveBeenCalledOnce();
  });

  it('imports a backup only after confirming the replacement', async () => {
    const backup = {
      ...emptyAppData(),
      transactions: [
        {
          id: 'x',
          kind: 'income' as const,
          amount: money(1000, 'BRL'),
          date: '2026-12-01',
          description: 'Do backup',
        },
      ],
    };
    saveTransaction({ id: 'old', kind: 'expense', amount: money(500, 'BRL'), date: today() });
    render(<SettingsPage />);

    const file = new File([exportBackup(backup, clock)], 'backup.json', {
      type: 'application/json',
    });
    fireEvent.change(screen.getByLabelText('Importar backup ou planilha'), {
      target: { files: [file] },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Substituir meus dados' }));

    expect(appData.value.transactions.map((item) => item.description)).toEqual(['Do backup']);
  });

  it('shows an error for a file that is not a backup', async () => {
    render(<SettingsPage />);

    const file = new File(['oi'], 'nota.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByLabelText('Importar backup ou planilha'), {
      target: { files: [file] },
    });

    expect((await screen.findByRole('alert')).textContent).toContain('não é um backup válido');
  });

  it('erases everything after a second tap', () => {
    saveTransaction({ id: 'a', kind: 'income', amount: money(500, 'BRL'), date: today() });
    render(<SettingsPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Apagar todos os dados' }));
    expect(appData.value.transactions).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Toque de novo para apagar tudo' }));

    expect(appData.value.transactions).toHaveLength(0);
  });
});
