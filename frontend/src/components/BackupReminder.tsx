import { backupOverdue, daysWithoutBackup } from '@financ-trip/backend';
import { exportBackupFile } from '../backup';
import { appData, today } from '../state/store';

// No Resumo: aparece quando o último backup passou de 30 dias (ou nunca houve) e some ao exportar
export function BackupReminder() {
  const data = appData.value;
  const date = today();

  if (!backupOverdue(data, date)) {
    return null;
  }

  const days = daysWithoutBackup(data, date);
  return (
    <section class="card pending-card rise" aria-label="Lembrete de backup">
      <h2 class="card-title">Hora do backup</h2>
      <p class="card-note">
        {data.settings.lastBackupAt
          ? `Faz ${days} dias desde o último backup.`
          : 'Você ainda não fez nenhum backup.'}{' '}
        Os dados ficam só neste aparelho: exporte e guarde o arquivo em um lugar seguro.
      </p>
      <button
        type="button"
        class="button button-primary reminder-button"
        onClick={exportBackupFile}
      >
        Exportar backup agora
      </button>
    </section>
  );
}
