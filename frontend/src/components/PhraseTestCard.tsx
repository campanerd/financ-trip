import { format, money } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import {
  aiSupport,
  MODEL_DOWNLOAD_MB,
  MODEL_NAME,
  phraseModel,
  phraseTestOn,
  setPhraseTest,
} from '../phrase/phraseModel';
import { buildPhraseRequest } from '../phrase/prompt';
import { parsePhraseReply, PhraseReplyError, type PhraseEntry } from '../phrase/reply';
import { type Reading, SAMPLES, scoreReading, summarize } from '../phrase/samples';
import { messageOf } from '../id';
import { deviceStore } from '../state/services';
import { type Choice, ChoiceRow } from './ChoiceRow';

// Teste (v1.2.1): lançar por frase com uma IA que roda dentro do aparelho. Só mede o peso e a
// qualidade do português; nada é salvo nos dados do app. Desligado de fábrica: enquanto estiver
// desligado, nada é baixado.

const SWITCH: readonly Choice<'off' | 'on'>[] = [
  { value: 'off', label: 'Desligado' },
  { value: 'on', label: 'Ligado' },
];
const amountText = (entry: PhraseEntry): string =>
  entry.amount === null ? 'sem valor' : format(money(Math.round(entry.amount * 100), 'BRL'));

const seconds = (ms: number): string => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

type Phase =
  { name: 'idle' } | { name: 'loading'; fraction: number; text: string } | { name: 'ready' };

type SingleResult = { entries: PhraseEntry[]; ms: number } | { error: string; ms: number };
type BatteryRow = { id: string; label: string; reading: Reading; ms: number; error?: string };

export function PhraseTestCard() {
  const [on, setOn] = useState(() => phraseTestOn(deviceStore));
  const toggle = (value: 'off' | 'on') => {
    setPhraseTest(deviceStore, value === 'on');
    setOn(value === 'on');
  };

  return (
    <section class="card rise" aria-label="Lançar por frase (teste)">
      <h2 class="card-title">Lançar por frase (teste)</h2>
      <p class="card-note">
        Experimento: escreva uma frase como "gastei R$45 no mercado" e uma IA que roda dentro do seu
        aparelho acha o valor. Por enquanto só mostra o que achou, não salva nada.
      </p>
      <div class="field phrase-switch">
        <ChoiceRow
          label="Lançar por frase"
          options={SWITCH}
          value={on ? 'on' : 'off'}
          onChange={toggle}
        />
      </div>
      {on ? (
        <PhraseTest />
      ) : (
        <p class="card-note">Desligado: nada é baixado e o app fica como sempre foi.</p>
      )}
    </section>
  );
}

function PhraseTest() {
  const support = aiSupport();
  if (support === 'insecure') {
    return (
      <p class="form-error" role="alert">
        O navegador só libera a IA em conexão segura (https). Abra o app pelo endereço do GitHub
        Pages, não por um endereço de rede local.
      </p>
    );
  }
  if (support === 'no-gpu') {
    return (
      <p class="form-error" role="alert">
        Este navegador não tem WebGPU, que a IA precisa. No iPhone, ela exige o iOS 18 ou mais novo.
      </p>
    );
  }
  return <Runner />;
}

function Runner() {
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [loadMs, setLoadMs] = useState<number>();
  const [single, setSingle] = useState<SingleResult>();
  const [battery, setBattery] = useState<BatteryRow[]>();
  const [removed, setRemoved] = useState(false);

  const load = async () => {
    setError(undefined);
    setRemoved(false);
    setPhase({ name: 'loading', fraction: 0, text: 'Começando…' });
    const started = performance.now();
    try {
      await phraseModel().load((progress) =>
        setPhase({ name: 'loading', fraction: progress.fraction, text: progress.text }),
      );
      setLoadMs(performance.now() - started);
      setPhase({ name: 'ready' });
    } catch (failure) {
      setError(messageOf(failure));
      setPhase({ name: 'idle' });
    }
  };

  const readOne = async (phrase: string) => {
    const started = performance.now();
    const request = buildPhraseRequest(phrase);
    const reply = await phraseModel().read(request);
    return { entries: parsePhraseReply(reply), ms: performance.now() - started };
  };

  const readPhrase = async () => {
    setBusy(true);
    setError(undefined);
    setBattery(undefined);
    const started = performance.now();
    try {
      setSingle(await readOne(text.trim()));
    } catch (failure) {
      setSingle({
        error: failure instanceof PhraseReplyError ? failure.message : messageOf(failure),
        ms: performance.now() - started,
      });
    } finally {
      setBusy(false);
    }
  };

  const runBattery = async () => {
    setBusy(true);
    setError(undefined);
    setSingle(undefined);
    setBattery([]);
    const rows: BatteryRow[] = [];
    for (const sample of SAMPLES) {
      const started = performance.now();
      try {
        const { entries, ms } = await readOne(sample.text);
        rows.push({
          id: sample.id,
          label: sample.label,
          reading: scoreReading(entries, sample.amounts),
          ms,
        });
      } catch (failure) {
        const message = failure instanceof PhraseReplyError ? failure.message : messageOf(failure);
        rows.push({
          id: sample.id,
          label: sample.label,
          reading: { countRight: false, amountsRight: false, problems: [message] },
          ms: performance.now() - started,
          error: message,
        });
      }
      setBattery([...rows]);
    }
    setBusy(false);
  };

  const remove = async () => {
    setBusy(true);
    try {
      await phraseModel().remove();
      setPhase({ name: 'idle' });
      setSingle(undefined);
      setBattery(undefined);
      setLoadMs(undefined);
      setRemoved(true);
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  };

  if (phase.name !== 'ready') {
    const loading = phase.name === 'loading';
    return (
      <>
        <p class="card-note">
          A IA é o modelo {MODEL_NAME}, de cerca de {MODEL_DOWNLOAD_MB} MB. O download acontece uma
          vez só e fica guardado no aparelho; use o Wi-Fi.
        </p>
        {loading ? (
          <div class="phrase-progress" role="status">
            <progress max={1} value={phase.fraction} />
            <p class="card-note">{phase.text}</p>
          </div>
        ) : (
          <div class="button-stack">
            <button type="button" class="button button-primary" onClick={load}>
              Carregar a IA
            </button>
          </div>
        )}
        {removed && <p class="success-note">IA apagada do aparelho.</p>}
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
      </>
    );
  }

  const summary =
    battery && battery.length === SAMPLES.length
      ? summarize(battery.map((row) => row.reading))
      : undefined;
  return (
    <>
      <p class="success-note">
        IA pronta{loadMs !== undefined && ` (carregou em ${seconds(loadMs)})`}.
      </p>
      <div class="field phrase-field">
        <label class="field-label" for="phrase-text">
          Frase
        </label>
        <textarea
          id="phrase-text"
          class="input phrase-text"
          rows={3}
          value={text}
          placeholder="gastei R$45 no mercado"
          onInput={(event) => setText(event.currentTarget.value)}
        />
      </div>
      <div class="button-stack">
        <button
          type="button"
          class="button button-primary"
          disabled={busy || text.trim() === ''}
          onClick={readPhrase}
        >
          {busy && !battery ? 'Lendo…' : 'Ler frase'}
        </button>
        <button type="button" class="button button-secondary" disabled={busy} onClick={runBattery}>
          {busy && battery
            ? `Rodando ${battery.length + 1} de ${SAMPLES.length}…`
            : `Rodar a bateria (${SAMPLES.length} frases)`}
        </button>
      </div>

      {single && (
        <div class="confirm-box confirm-box-soft" role="status">
          {'error' in single ? (
            <p>{single.error}</p>
          ) : single.entries.length === 0 ? (
            <p>A IA não achou nenhum valor nesta frase.</p>
          ) : (
            <ul class="phrase-list">
              {single.entries.map((entry, index) => (
                <li key={index}>
                  <strong>{amountText(entry)}</strong>
                  <span class="field-hint">{entry.excerpt}</span>
                </li>
              ))}
            </ul>
          )}
          <p class="field-hint">Levou {seconds(single.ms)}.</p>
        </div>
      )}

      {battery && battery.length > 0 && (
        <div class="phrase-battery" role="status">
          {summary && (
            <p class="phrase-summary">
              Valores certos em{' '}
              <strong>
                {summary.amountsRight} de {summary.total}
              </strong>{' '}
              frases. Tempo médio por frase:{' '}
              <strong>
                {seconds(battery.reduce((sum, row) => sum + row.ms, 0) / battery.length)}
              </strong>
              .
            </p>
          )}
          <ul class="phrase-list">
            {battery.map((row) => (
              <li key={row.id}>
                <span>
                  {row.reading.amountsRight ? '✓' : '✗'} {row.label}{' '}
                  <span class="field-hint">({seconds(row.ms)})</span>
                </span>
                {row.reading.problems.map((problem) => (
                  <span key={problem} class="field-hint">
                    {problem}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <p class="form-error" role="alert">
          {error}
        </p>
      )}
      <div class="button-stack">
        <button type="button" class="button button-danger" disabled={busy} onClick={remove}>
          Apagar a IA do aparelho
        </button>
      </div>
    </>
  );
}
