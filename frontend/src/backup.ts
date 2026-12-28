import {
  type AppData,
  backupFileName,
  buildWorkbook,
  exportBackup,
  importBackup,
  importWorkbook,
  readXlsx,
  spreadsheetFileName,
  systemClock,
  withLastBackup,
  writeXlsx,
} from '@financ-trip/backend';
import { signal } from '@preact/signals';
import { type SaveResult, saveFile } from './device';
import { newId } from './id';
import { repository } from './state/services';
import { appData, cdiHistory, currentRates, today, updateData } from './state/store';

// Exporta o backup e, se a pessoa não cancelar, guarda o dia: é isso que cala o lembrete do Resumo.
// O próprio arquivo já sai com o dia, para o lembrete continuar certo depois de importar.
export async function exportBackupFile(): Promise<SaveResult> {
  const date = today();
  const data = appData.value;
  const result = await saveFile(
    backupFileName(systemClock),
    exportBackup({ ...data, settings: withLastBackup(data.settings, date) }, systemClock),
  );
  if (result !== 'cancelled') {
    updateData((current) => ({ ...current, settings: withLastBackup(current.settings, date) }));
  }
  return result;
}

export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function exportSpreadsheetFile(): Promise<SaveResult> {
  const sheets = buildWorkbook(appData.value, {
    today: today(),
    rates: currentRates.value,
    cdi: cdiHistory.value,
  });
  // O tipo do fflate não diz que o buffer é comum; copiar garante
  return saveFile(spreadsheetFileName(systemClock), new Uint8Array(writeXlsx(sheets)), XLSX_TYPE);
}

// Lê um backup ou uma planilha. Vale o conteúdo, não o nome: todo .xlsx é um zip e começa com "PK".
export async function readDataFile(file: File): Promise<AppData> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return bytes[0] === 0x50 && bytes[1] === 0x4b
    ? importWorkbook(readXlsx(bytes), newId)
    : importBackup(new TextDecoder().decode(bytes));
}

// Há uma cópia de antes da última importação para trazer de volta?
export const canUndoImport = signal(repository.loadBeforeImport() !== undefined);

// Troca os dados do app pelos do arquivo, guardando antes uma cópia dos atuais
export function replaceData(incoming: AppData): void {
  repository.keepBeforeImport(appData.value);
  canUndoImport.value = true;
  updateData(() => incoming);
}

export function undoImport(): void {
  const previous = repository.loadBeforeImport();
  if (previous) {
    updateData(() => previous);
  }
  discardImportCopy();
}

export function discardImportCopy(): void {
  repository.discardBeforeImport();
  canUndoImport.value = false;
}
