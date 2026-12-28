import type { AppData } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import {
  canUndoImport,
  exportBackupFile,
  exportSpreadsheetFile,
  readDataFile,
  replaceData,
  undoImport,
  XLSX_TYPE,
} from '../backup';
import type { SaveResult } from '../device';
import { formatShortDate } from '../format';
import { messageOf } from '../id';
import { appData } from '../state/store';

function describe(data: AppData): string {
  const assetCosts = data.goals.reduce(
    (count, goal) => count + (goal.type === 'trip' ? 0 : goal.plan.extraCosts.length),
    0,
  );
  const parts = [
    `${data.goals.length} metas`,
    `${data.transactions.length} lançamentos`,
    `${data.installmentPurchases.length} compras parceladas`,
    `${data.plannedEntries.length} previsões`,
    `${data.recurringItems.length} fixos`,
    `${data.trip.monthlyCosts.length + data.trip.oneOffCosts.length + assetCosts} gastos nos planos`,
  ];
  return parts.join(', ');
}

// Exportar e importar: o seguro contra trocar de celular ou apagar o app sem querer. A planilha tem
// os mesmos dados, para ver e editar no computador.
export function BackupCard() {
  const lastBackup = appData.value.settings.lastBackupAt;
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  const [incoming, setIncoming] = useState<AppData>();
  const [confirmingUndo, setConfirmingUndo] = useState(false);

  const save = async (exportFile: () => Promise<SaveResult>, done: string) => {
    setError(undefined);
    setMessage(undefined);
    try {
      const result = await exportFile();
      setMessage(result === 'cancelled' ? undefined : done);
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const pickFile = async (event: Event) => {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    setMessage(undefined);
    try {
      setIncoming(await readDataFile(file));
      setError(undefined);
    } catch (failure) {
      setIncoming(undefined);
      setError(messageOf(failure));
    }
  };

  const replace = () => {
    if (!incoming) {
      return;
    }
    try {
      replaceData(incoming);
      setMessage('Dados importados.');
    } catch (failure) {
      setError(messageOf(failure));
    }
    setIncoming(undefined);
  };

  const undo = () => {
    if (!confirmingUndo) {
      setConfirmingUndo(true);
      return;
    }
    undoImport();
    setConfirmingUndo(false);
    setMessage('Importação desfeita.');
  };

  return (
    <section class="card rise" aria-label="Backup">
      <h2 class="card-title">Backup</h2>
      <p class="card-note">
        Os dados ficam só neste iPhone. Exporte de vez em quando e guarde o arquivo.
        {lastBackup
          ? ` Último backup: ${formatShortDate(lastBackup)}.`
          : ' Nenhum backup feito ainda.'}
      </p>
      <div class="button-stack">
        <button
          type="button"
          class="button button-primary"
          onClick={() =>
            save(
              exportBackupFile,
              'Backup pronto. Guarde o arquivo em um lugar seguro, como o app Arquivos ou o iCloud.',
            )
          }
        >
          Exportar backup
        </button>
        <button
          type="button"
          class="button button-secondary"
          onClick={() =>
            save(exportSpreadsheetFile, 'Planilha pronta. Dá para editar e importar de volta.')
          }
        >
          Exportar para Excel
        </button>
        <label class="button button-secondary file-button">
          Importar backup ou planilha
          <input
            type="file"
            accept={`application/json,.json,${XLSX_TYPE},.xlsx`}
            onChange={pickFile}
          />
        </label>
      </div>
      {incoming && (
        <div class="confirm-box" role="alert">
          <p>
            O arquivo tem {describe(incoming)}. Importar <strong>substitui</strong> tudo o que está
            no app agora ({describe(appData.value)}).
          </p>
          <div class="button-stack">
            <button type="button" class="button button-danger" onClick={replace}>
              Substituir meus dados
            </button>
            <button
              type="button"
              class="button button-secondary"
              onClick={() => setIncoming(undefined)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      {message && <p class="success-note">{message}</p>}
      {error && (
        <p class="form-error" role="alert">
          {error}
        </p>
      )}
      {canUndoImport.value && !incoming && (
        <>
          <p class="card-note undo-import">
            Há uma cópia dos dados de antes da última importação. Voltar a ela descarta o que mudou
            depois.
          </p>
          <button type="button" class="button button-secondary danger-full" onClick={undo}>
            {confirmingUndo ? 'Toque de novo para desfazer' : 'Desfazer a importação'}
          </button>
        </>
      )}
    </section>
  );
}
