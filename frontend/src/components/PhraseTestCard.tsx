import { readPhrase, type ReadItem } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { amountText, describeItem, sameAmounts } from '../phrase/describe';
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
import {
  type CodeReading,
  type Reading,
  SAMPLES,
  scoreCode,
  scoreReading,
  summarize,
} from '../phrase/samples';
import { messageOf } from '../id';
import { deviceStore } from '../state/services';
import { today } from '../state/store';
import { type Choice, ChoiceRow } from './ChoiceRow';

// Beta (v1.2.1): lançar por frase. O código lê a frase na hora; a IA, que roda dentro do aparelho,
// é opcional e serve para conferir o código. Por enquanto só mostra o que achou, não salva nada.
// Desligado de fábrica: enquanto estiver desligado, nada é baixado.

const SWITCH: readonly Choice<'off' | 'on'>[] = [
  { value: 'off', label: 'Desligado' },
  { value: 'on', label: 'Ligado' },
];
const entryText = (entry: PhraseEntry): string =>
  entry.amount === null ? 'sem valor' : amountText(Math.round(entry.amount * 100));

const seconds = (ms: number): string => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
const mark = (right: boolean): string => (right ? '✓' : '✗');
const failureText = (failure: unknown): string =>
  failure instanceof PhraseReplyError ? failure.message : messageOf(failure);

type Phase =
  { name: 'idle' } | { name: 'loading'; fraction: number; text: string } | { name: 'ready' };

type AiSingle = { entries: PhraseEntry[]; ms: number } | { error: string; ms: number };
type Single = { items: ReadItem[]; ai?: AiSingle };
type AiRow = { reading: Reading; ms: number };
type BatteryRow = { id: string; label: string; code: CodeReading; ai?: AiRow };

export function PhraseTestCard() {
  const [on, setOn] = useState(() => phraseTestOn(deviceStore));
  const toggle = (value: 'off' | 'on') => {
    setPhraseTest(deviceStore, value === 'on');
    setOn(value === 'on');
  };

  return (
    <section class="card rise" aria-label="Lançar por frase (beta)">
      <h2 class="card-title">Lançar por frase (beta)</h2>
      <p class="card-note">
        Experimento: escreva uma frase como "gastei R$45 no mercado" e o app acha o valor, o tipo, a
        data e a categoria. Por enquanto só mostra o que achou, não salva nada.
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

// A IA do aparelho: baixar, ficar pronta e apagar
function useAi() {
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [loadMs, setLoadMs] = useState<number>();
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState<string>();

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

  const remove = async (): Promise<boolean> => {
    try {
      await phraseModel().remove();
      setPhase({ name: 'idle' });
      setLoadMs(undefined);
      setRemoved(true);
      return true;
    } catch (failure) {
      setError(messageOf(failure));
      return false;
    }
  };

  return { phase, loadMs, removed, error, load, remove };
}

async function readWithAi(phrase: string): Promise<{ entries: PhraseEntry[]; ms: number }> {
  const started = performance.now();
  const reply = await phraseModel().read(buildPhraseRequest(phrase));
  return { entries: parsePhraseReply(reply), ms: performance.now() - started };
}

function PhraseTest() {
  const ai = useAi();
  const aiReady = ai.phase.name === 'ready';
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [single, setSingle] = useState<Single>();
  const [battery, setBattery] = useState<BatteryRow[]>();

  const readOne = async () => {
    const phrase = text.trim();
    const items = readPhrase(phrase);
    setBattery(undefined);
    setSingle({ items });
    if (!aiReady) {
      return;
    }
    setBusy(true);
    const started = performance.now();
    try {
      setSingle({ items, ai: await readWithAi(phrase) });
    } catch (failure) {
      setSingle({ items, ai: { error: failureText(failure), ms: performance.now() - started } });
    } finally {
      setBusy(false);
    }
  };

  const runBattery = async () => {
    setSingle(undefined);
    const rows: BatteryRow[] = SAMPLES.map((sample) => ({
      id: sample.id,
      label: sample.label,
      code: scoreCode(readPhrase(sample.text), sample.items),
    }));
    setBattery([...rows]);
    if (!aiReady) {
      return;
    }
    setBusy(true);
    for (const [index, sample] of SAMPLES.entries()) {
      const started = performance.now();
      try {
        const { entries, ms } = await readWithAi(sample.text);
        rows[index] = {
          ...rows[index]!,
          ai: { reading: scoreReading(entries, sample.amounts), ms },
        };
      } catch (failure) {
        rows[index] = {
          ...rows[index]!,
          ai: {
            reading: { countRight: false, amountsRight: false, problems: [failureText(failure)] },
            ms: performance.now() - started,
          },
        };
      }
      setBattery([...rows]);
    }
    setBusy(false);
  };

  const removeAi = async () => {
    setBusy(true);
    if (await ai.remove()) {
      setSingle((current) => current && { items: current.items });
      setBattery((current) => current?.map(({ ai: _ai, ...row }) => row));
    }
    setBusy(false);
  };

  const aiDone = battery?.filter((row) => row.ai).length ?? 0;
  return (
    <>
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
          onClick={readOne}
        >
          {busy && single ? 'Lendo…' : 'Ler frase'}
        </button>
        <button type="button" class="button button-secondary" disabled={busy} onClick={runBattery}>
          {busy && battery
            ? `Rodando ${aiDone + 1} de ${SAMPLES.length}…`
            : `Rodar a bateria (${SAMPLES.length} frases)`}
        </button>
      </div>

      {single && <SingleResult single={single} />}
      {battery && <BatteryResult rows={battery} />}
      <AiSection ai={ai} busy={busy} onRemove={removeAi} />
    </>
  );
}

function ItemList({ items }: { items: readonly ReadItem[] }) {
  const day = today();
  return (
    <ul class="phrase-list" aria-label="Código leu">
      {items.map((item, index) => (
        <li key={index}>
          <strong>{describeItem(item, day)}</strong>
          <span class="field-hint">
            {item.excerpt}
            {item.fuzzy && ' · conferir: o valor tinha erro de escrita'}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SingleResult({ single }: { single: Single }) {
  const { items, ai } = single;
  return (
    <div class="confirm-box confirm-box-soft" role="status">
      <p class="field-label">Código leu</p>
      {items.length === 0 ? (
        <p>O código não achou nenhum valor nesta frase.</p>
      ) : (
        <ItemList items={items} />
      )}
      {ai && (
        <>
          <p class="field-label">IA leu</p>
          {'error' in ai ? (
            <p>{ai.error}</p>
          ) : ai.entries.length === 0 ? (
            <p>A IA não achou nenhum valor nesta frase.</p>
          ) : (
            <ul class="phrase-list" aria-label="IA leu">
              {ai.entries.map((entry, index) => (
                <li key={index}>
                  <strong>{entryText(entry)}</strong>
                  <span class="field-hint">{entry.excerpt}</span>
                </li>
              ))}
            </ul>
          )}
          <p class="field-hint">
            Levou {seconds(ai.ms)}.
            {'entries' in ai &&
              (sameAmounts(items, ai.entries)
                ? ' O código e a IA acharam os mesmos valores.'
                : ' O código e a IA divergem nos valores: confira.')}
          </p>
        </>
      )}
    </div>
  );
}

function BatteryResult({ rows }: { rows: readonly BatteryRow[] }) {
  const code = summarize(rows.map((row) => row.code));
  const codeAll = rows.filter((row) => row.code.allRight).length;
  const aiRows = rows.flatMap((row) => (row.ai ? [row.ai] : []));
  const aiSummary =
    aiRows.length === rows.length ? summarize(aiRows.map((row) => row.reading)) : undefined;
  return (
    <div class="phrase-battery" role="status">
      <p class="phrase-summary">
        Código: valores certos em{' '}
        <strong>
          {code.amountsRight} de {code.total}
        </strong>{' '}
        frases; valor, tipo, data e categoria certos em{' '}
        <strong>
          {codeAll} de {code.total}
        </strong>
        .
      </p>
      {aiSummary && (
        <p class="phrase-summary">
          IA: valores certos em{' '}
          <strong>
            {aiSummary.amountsRight} de {aiSummary.total}
          </strong>{' '}
          frases. Tempo médio por frase:{' '}
          <strong>{seconds(aiRows.reduce((sum, row) => sum + row.ms, 0) / aiRows.length)}</strong>.
        </p>
      )}
      <ul class="phrase-list">
        {rows.map((row) => (
          <li key={row.id}>
            <span>{row.label}</span>
            <span class="field-hint">
              Código {mark(row.code.allRight)}
              {row.ai && ` · IA ${mark(row.ai.reading.amountsRight)} (${seconds(row.ai.ms)})`}
            </span>
            {row.code.problems.map((problem) => (
              <span key={problem} class="field-hint">
                {problem}
              </span>
            ))}
            {row.ai?.reading.problems.map((problem) => (
              <span key={problem} class="field-hint">
                {problem}
              </span>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

// A IA é opcional: sem ela o código lê do mesmo jeito, só não há a conferência
function AiSection({
  ai,
  busy,
  onRemove,
}: {
  ai: ReturnType<typeof useAi>;
  busy: boolean;
  onRemove: () => void;
}) {
  const { phase } = ai;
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

  return (
    <>
      <p class="card-note">
        {phase.name === 'ready'
          ? 'A IA confere o que o código leu.'
          : `Opcional: carregue a IA para conferir o código. Ela é o modelo ${MODEL_NAME}, de cerca de ${MODEL_DOWNLOAD_MB} MB; o download acontece uma vez só e fica guardado no aparelho (use o Wi-Fi).`}
      </p>
      {phase.name === 'loading' && (
        <div class="phrase-progress" role="status">
          <progress max={1} value={phase.fraction} />
          <p class="card-note">{phase.text}</p>
        </div>
      )}
      {phase.name === 'idle' && (
        <div class="button-stack">
          <button type="button" class="button button-secondary" onClick={ai.load}>
            Carregar a IA
          </button>
        </div>
      )}
      {phase.name === 'ready' && (
        <>
          <p class="success-note">
            IA pronta{ai.loadMs !== undefined && ` (carregou em ${seconds(ai.loadMs)})`}.
          </p>
          <div class="button-stack">
            <button type="button" class="button button-danger" disabled={busy} onClick={onRemove}>
              Apagar a IA do aparelho
            </button>
          </div>
        </>
      )}
      {ai.removed && <p class="success-note">IA apagada do aparelho.</p>}
      {ai.error && (
        <p class="form-error" role="alert">
          {ai.error}
        </p>
      )}
    </>
  );
}
