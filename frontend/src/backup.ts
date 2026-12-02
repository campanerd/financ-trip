import { backupFileName, exportBackup, systemClock, withLastBackup } from '@financ-trip/backend';
import { type SaveResult, saveFile } from './device';
import { appData, today, updateData } from './state/store';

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
