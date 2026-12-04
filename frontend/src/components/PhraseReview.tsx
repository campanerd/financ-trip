import type { ReadItem, TransactionKind } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { describeItem, KIND_LABELS } from '../phrase/describe';
import { type Launched, launchItem, undoLaunch } from '../phrase/launch';
import { messageOf } from '../id';
import { appData, today } from '../state/store';
import { type Choice, ChoiceRow } from './ChoiceRow';
import { TransactionSheet } from './TransactionSheet';

// Revisão do que o código leu da frase: cada item vira lançamento (ou previsão, se for no
// futuro) só quando a pessoa toca em "Lançar". Depois dá para desfazer ou editar.

const KINDS: readonly Choice<TransactionKind>[] = [
  { value: 'expense', label: KIND_LABELS.expense, tone: 'expense' },
  { value: 'income', label: KIND_LABELS.income, tone: 'income' },
  { value: 'saving', label: KIND_LABELS.saving, tone: 'saving' },
];

type Row = { kind?: TransactionKind; launched?: Launched; error?: string };

export function PhraseReview({ items }: { items: readonly ReadItem[] }) {
  const [rows, setRows] = useState<readonly Row[]>(() =>
    items.map((item) => ({ kind: item.kind })),
  );
  const [editing, setEditing] = useState<string>();

  const change = (index: number, patch: Row) =>
    setRows((current) => current.map((row, at) => (at === index ? { ...row, ...patch } : row)));

  const launch = (index: number) => {
    const kind = rows[index]?.kind;
    if (!kind) {
      return;
    }
    try {
      change(index, { launched: launchItem(items[index]!, kind, today()), error: undefined });
    } catch (failure) {
      change(index, { error: messageOf(failure) });
    }
  };

  const undo = (index: number) => {
    const launched = rows[index]?.launched;
    if (launched) {
      undoLaunch(launched);
      change(index, { launched: undefined, error: undefined });
    }
  };

  const pending = rows.flatMap((row, index) => (!row.launched && row.kind ? [index] : []));
  const transaction = appData.value.transactions.find((entry) => entry.id === editing);
  return (
    <>
      <ul class="phrase-list phrase-review" aria-label="Código leu">
        {items.map((item, index) => {
          const row = rows[index]!;
          return (
            <li key={index}>
              <strong>{describeItem({ ...item, kind: row.kind }, today())}</strong>
              <span class="field-hint">
                {item.excerpt}
                {item.fuzzy && ' · conferir: o valor tinha erro de escrita'}
              </span>
              {!item.kind && !row.launched && (
                <ChoiceRow
                  label={`Tipo do lançamento ${index + 1}`}
                  options={KINDS}
                  value={row.kind as TransactionKind}
                  onChange={(kind) => change(index, { kind })}
                  compact
                />
              )}
              {row.launched ? (
                <LaunchedRow
                  launched={row.launched}
                  onUndo={() => undo(index)}
                  onEdit={() => setEditing(row.launched!.id)}
                />
              ) : (
                <button
                  type="button"
                  class="button button-secondary"
                  disabled={!row.kind}
                  onClick={() => launch(index)}
                >
                  {item.when === 'future' ? 'Criar previsão' : 'Lançar'}
                </button>
              )}
              {row.error && (
                <p class="form-error" role="alert">
                  {row.error}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {items.length > 1 && pending.length > 1 && (
        <button
          type="button"
          class="button button-primary"
          onClick={() => pending.forEach((index) => launch(index))}
        >
          Lançar todos ({pending.length})
        </button>
      )}
      {editing && transaction && (
        <TransactionSheet
          transaction={transaction}
          defaultDate={transaction.date}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}

function LaunchedRow({
  launched,
  onUndo,
  onEdit,
}: {
  launched: Launched;
  onUndo: () => void;
  onEdit: () => void;
}) {
  // Se a pessoa excluiu o lançamento na edição, ele não existe mais
  const gone =
    launched.type === 'transaction' &&
    !appData.value.transactions.some((entry) => entry.id === launched.id);
  return (
    <div class="phrase-done">
      <span class="success-note">
        {gone
          ? 'Lançamento excluído.'
          : launched.type === 'planned'
            ? 'Previsão criada ✓'
            : 'Lançado ✓'}
      </span>
      {!gone && (
        <div class="button-stack phrase-actions">
          <button type="button" class="button button-secondary" onClick={onUndo}>
            Desfazer
          </button>
          {launched.type === 'transaction' && (
            <button type="button" class="button button-secondary" onClick={onEdit}>
              Editar
            </button>
          )}
        </div>
      )}
    </div>
  );
}
