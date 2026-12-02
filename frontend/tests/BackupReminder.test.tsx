import { emptyAppData, money, withLastBackup } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SummaryPage } from '../src/pages/SummaryPage';
import { appData, rateState, saveTransaction, today, updateData } from '../src/state/store';

// Data de N dias atrás, no formato do app
const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const spentOn = (date: string) =>
  saveTransaction({ id: date, kind: 'expense', amount: money(1000, 'BRL'), date });

describe('backup reminder', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
    rateState.value = { loading: false };
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('does not show up for someone who just started', () => {
    spentOn(daysAgo(3));
    render(<SummaryPage />);

    expect(screen.queryByLabelText('Lembrete de backup')).toBeNull();
  });

  it('shows up when there was never a backup and the data is older than 30 days', () => {
    spentOn(daysAgo(40));
    render(<SummaryPage />);

    expect(screen.getByLabelText('Lembrete de backup').textContent).toContain(
      'ainda não fez nenhum backup',
    );
  });

  it('says how long it has been since the last backup', () => {
    spentOn(daysAgo(90));
    updateData((data) => ({ ...data, settings: withLastBackup(data.settings, daysAgo(45)) }));
    render(<SummaryPage />);

    expect(screen.getByLabelText('Lembrete de backup').textContent).toContain('Faz 45 dias');
  });

  it('exports right from the reminder and goes away', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:backup');
    URL.revokeObjectURL = vi.fn();
    spentOn(daysAgo(40));
    render(<SummaryPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Exportar backup agora' }));

    await vi.waitFor(() => expect(appData.value.settings.lastBackupAt).toBe(today()));
    expect(screen.queryByLabelText('Lembrete de backup')).toBeNull();
  });
});
