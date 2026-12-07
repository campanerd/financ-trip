import {
  type AppData,
  ASSET_GOAL_TYPES,
  effectiveRate,
  emptyAppData,
  importBackup,
  withFeePercent,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { AboutCard } from '../components/AboutCard';
import { GoalTypePicker } from '../components/GoalTypePicker';
import { Icon } from '../components/Icon';
import { PhraseTestCard } from '../components/PhraseTestCard';
import { exportBackupFile } from '../backup';
import { currencyInfo } from '../currencies';
import { isInstalled } from '../device';
import { formatRate, formatShortDate } from '../format';
import { messageOf } from '../id';
import { storageIsPersistent } from '../state/services';
import { appData, currentRate, foreignCurrency, goalType, updateData } from '../state/store';

export function SettingsPage() {
  const type = goalType.value;

  return (
    <>
      {!storageIsPersistent && (
        <section class="card rise">
          <p class="notice">
            Este navegador não está guardando os dados (aba anônima?). Tudo some ao fechar. Abra o
            app pelo ícone da tela inicial.
          </p>
        </section>
      )}
      {/* Trocar o tipo da meta fica aqui, depois da primeira escolha na aba da meta */}
      {type !== 'unchosen' && <GoalTypePicker current={type} />}
      <FeeCard />
      <BackupCard />
      <InstallCard />
      <PhraseTestCard />
      <DangerCard />
      <AboutCard />
      <p class="about">
        MetaTrip · seus dados ficam só neste aparelho
        <br />
        Cotação: AwesomeAPI, com a Frankfurter (BCE) de reserva
      </p>
    </>
  );
}

// Taxa de câmbio somada à cotação (IOF, corretora, Wise)
function FeeCard() {
  const fee = appData.value.settings.feePercent;
  const rate = currentRate.value;
  const [text, setText] = useState(String(fee).replace('.', ','));
  const [error, setError] = useState<string>();

  const change = (value: string) => {
    setText(value);
    const parsed = Number(value.replace(',', '.') || '0');
    try {
      updateData((data) => ({ ...data, settings: withFeePercent(data.settings, parsed) }));
      setError(undefined);
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <section class="card rise" aria-label="Câmbio">
      <h2 class="card-title">Câmbio</h2>
      <div class="field">
        <label class="field-label" for="fee-percent">
          Taxa total da conversão (%)
        </label>
        <input
          id="fee-percent"
          class="input"
          inputMode="decimal"
          value={text}
          onInput={(event) => change(event.currentTarget.value)}
        />
        <p class="field-hint">
          Some o IOF e o que a corretora ou o Wise cobram. O app usa essa taxa em toda conversão,
          para o "falta" ser o valor real.
        </p>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        {rate && !error && (
          <p class="rate-fee">
            Hoje, 1 {currencyInfo[foreignCurrency.value].symbol} sai por{' '}
            <strong class="num">{formatRate(effectiveRate(rate, fee))}</strong>
          </p>
        )}
      </div>
    </section>
  );
}

function describe(data: AppData): string {
  const assetCosts = ASSET_GOAL_TYPES.reduce(
    (count, type) => count + data.assets[type].extraCosts.length,
    0,
  );
  const parts = [
    `${data.transactions.length} lançamentos`,
    `${data.installmentPurchases.length} compras parceladas`,
    `${data.plannedEntries.length} previsões`,
    `${data.recurringItems.length} fixos`,
    `${data.trip.monthlyCosts.length + data.trip.oneOffCosts.length + assetCosts} gastos nos planos`,
  ];
  return parts.join(', ');
}

// Exportar e importar: o seguro contra trocar de celular ou apagar o app sem querer
function BackupCard() {
  const lastBackup = appData.value.settings.lastBackupAt;
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  const [incoming, setIncoming] = useState<AppData>();

  const exportData = async () => {
    setError(undefined);
    const result = await exportBackupFile();
    setMessage(
      result === 'cancelled'
        ? undefined
        : 'Backup pronto. Guarde o arquivo em um lugar seguro, como o app Arquivos ou o iCloud.',
    );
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
      setIncoming(importBackup(await file.text()));
      setError(undefined);
    } catch (failure) {
      setIncoming(undefined);
      setError(messageOf(failure));
    }
  };

  const replace = () => {
    if (incoming) {
      updateData(() => incoming);
      setIncoming(undefined);
      setMessage('Backup restaurado.');
    }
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
        <button type="button" class="button button-primary" onClick={exportData}>
          Exportar backup
        </button>
        <label class="button button-secondary file-button">
          Importar backup
          <input type="file" accept="application/json,.json" onChange={pickFile} />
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
    </section>
  );
}

// Como colocar o app na tela inicial do iPhone (some quando já está instalado)
function InstallCard() {
  if (isInstalled()) {
    return (
      <section class="card rise" aria-label="Instalação">
        <p class="installed">
          <span class="row-icon" data-kind="income">
            <Icon name="check" size={20} />
          </span>
          Instalado na tela inicial
        </p>
      </section>
    );
  }
  return (
    <section class="card rise" aria-label="Instalação">
      <h2 class="card-title">Instalar no iPhone</h2>
      <ol class="steps">
        <li>
          Abra este endereço no <strong>Safari</strong>.
        </li>
        <li>
          Toque em <strong>Compartilhar</strong> (o quadrado com a seta para cima).
        </li>
        <li>
          Escolha <strong>Adicionar à Tela de Início</strong>.
        </li>
        <li>Use sempre pelo ícone: o app instalado guarda os dados separado do Safari.</li>
      </ol>
    </section>
  );
}

function DangerCard() {
  const [confirming, setConfirming] = useState(false);

  const erase = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    updateData(() => emptyAppData());
    setConfirming(false);
  };

  return (
    <section class="card rise" aria-label="Apagar dados">
      <h2 class="card-title">Recomeçar</h2>
      <p class="card-note">
        Apaga lançamentos, previsões, fixos e os planos da meta. Não tem volta.
      </p>
      <button type="button" class="button button-danger danger-full" onClick={erase}>
        {confirming ? 'Toque de novo para apagar tudo' : 'Apagar todos os dados'}
      </button>
    </section>
  );
}
