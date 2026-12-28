import { emptyAppData, money, readXlsx } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canUndoImport, readDataFile, undoImport } from '../src/backup';
import { BackupCard } from '../src/components/BackupCard';
import { appData, rateState, saveTransaction, today, updateData } from '../src/state/store';
import { startWithGoal } from './goals';

// O arquivo que iria para a pessoa
let saved: File | undefined;

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const descriptions = () => appData.value.transactions.map((item) => item.description);

async function exportToExcel(): Promise<File> {
  saved = undefined;
  click('Exportar para Excel');
  await screen.findByText(/Planilha pronta/);
  return saved!;
}

const pick = (file: File) =>
  fireEvent.change(screen.getByLabelText('Importar backup ou planilha'), {
    target: { files: [file] },
  });

beforeEach(() => {
  rateState.value = { loading: false };
  URL.createObjectURL = vi.fn((file: File) => {
    saved = file;
    return 'blob:planilha';
  });
  URL.revokeObjectURL = vi.fn();
  const goalId = startWithGoal('car');
  saveTransaction({
    id: 's1',
    kind: 'saving',
    amount: money(100000, 'BRL'),
    date: today(),
    description: 'Do arquivo',
    goalId,
  });
});

afterEach(() => {
  cleanup();
  undoImport();
  localStorage.clear();
  updateData(() => emptyAppData());
});

describe('spreadsheet', () => {
  it('exports a real xlsx file that comes back the same', async () => {
    render(<BackupCard />);
    const file = await exportToExcel();

    expect(file.name).toBe(`metatrip-planilha-${today()}.xlsx`);
    const { sheets } = readXlsx(new Uint8Array(await file.arrayBuffer()));
    expect(sheets[1].name).toBe('Lançamentos');
    // O export não conta como backup: o lembrete do Resumo continua
    expect(appData.value.settings.lastBackupAt).toBeUndefined();
    expect(await readDataFile(file)).toEqual({
      ...appData.value,
      mainGoalId: appData.value.goals[0].id,
    });
  });

  it('shows what comes in, replaces only after the yes, and can be undone', async () => {
    render(<BackupCard />);
    const file = await exportToExcel();
    updateData(() => emptyAppData());
    saveTransaction({
      id: 'now',
      kind: 'income',
      amount: money(500, 'BRL'),
      date: today(),
      description: 'De agora',
    });

    pick(file);
    expect((await screen.findByRole('alert')).textContent).toContain('1 metas, 1 lançamentos');
    expect(descriptions()).toEqual(['De agora']);
    click('Substituir meus dados');
    expect(descriptions()).toEqual(['Do arquivo']);

    click('Desfazer a importação');
    expect(descriptions()).toEqual(['Do arquivo']);
    click('Toque de novo para desfazer');
    expect(descriptions()).toEqual(['De agora']);
    expect(canUndoImport.value).toBe(false);
    expect(screen.queryByRole('button', { name: 'Desfazer a importação' })).toBeNull();
  });

  it('refuses a file that is a zip but not a spreadsheet', async () => {
    render(<BackupCard />);
    pick(new File(['PK oi'], 'fotos.zip'));
    expect((await screen.findByRole('alert')).textContent).toContain('não é uma planilha');
    expect(descriptions()).toEqual(['Do arquivo']);
  });
});
