import { effectiveRate, emptyAppData, withFeePercent } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { discardImportCopy } from '../backup';
import { AboutCard } from '../components/AboutCard';
import { BackupCard } from '../components/BackupCard';
import { Icon } from '../components/Icon';
import { IconBadgeCard } from '../components/IconBadgeCard';
import { NewYearThemeCard } from '../components/NewYearThemeCard';
import { PhraseTestCard } from '../components/PhraseTestCard';
import { currencyInfo } from '../currencies';
import { isInstalled } from '../device';
import { formatRate } from '../format';
import { messageOf } from '../id';
import { storageIsPersistent } from '../state/services';
import { appData, currentRate, foreignCurrency, updateData } from '../state/store';

export function SettingsPage() {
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
      <NewYearThemeCard />
      <FeeCard />
      <BackupCard />
      <InstallCard />
      <IconBadgeCard />
      <PhraseTestCard />
      <DangerCard />
      <AboutCard />
      <p class="about">
        MetaTrip · seus dados ficam só neste aparelho
        <br />
        Cotação: AwesomeAPI, com a Frankfurter (BCE) de reserva
        <br />
        CDI: Banco Central do Brasil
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
    // Apagar tudo inclui a cópia de antes da última importação
    discardImportCopy();
    setConfirming(false);
  };

  return (
    <section class="card rise" aria-label="Apagar dados">
      <h2 class="card-title">Recomeçar</h2>
      <p class="card-note">Apaga lançamentos, previsões, fixos e as metas. Não tem volta.</p>
      <button type="button" class="button button-danger danger-full" onClick={erase}>
        {confirming ? 'Toque de novo para apagar tudo' : 'Apagar todos os dados'}
      </button>
    </section>
  );
}
