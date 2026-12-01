import type { RecurringItem, YearMonth } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { appData, formatDisplay } from '../state/store';
import { Icon } from './Icon';
import { RecurringSheet } from './RecurringSheet';

// Cadastro das contas e entradas que se repetem todo mês
export function RecurringCard({ month }: { month: YearMonth }) {
  const items = appData.value.recurringItems;
  // null = fechado; 'new' = cadastro novo
  const [editing, setEditing] = useState<RecurringItem | 'new' | null>(null);

  return (
    <section class="card list-card rise" aria-label="Fixos do mês">
      <div class="card-head card-head-padded">
        <h2 class="card-title">Fixos do mês</h2>
        <button type="button" class="chip-button" onClick={() => setEditing('new')}>
          <Icon name="plus" size={16} />
          Fixo
        </button>
      </div>

      {items.length === 0 ? (
        <p class="list-empty">
          Contas que se repetem, como internet ou academia. Cada mês o app pergunta se já pagou.
        </p>
      ) : (
        items.map((item) => (
          <button key={item.id} type="button" class="row" onClick={() => setEditing(item)}>
            <span class="row-icon" data-kind={item.kind}>
              <Icon name="month" size={20} />
            </span>
            <span class="row-main">
              <span class="row-title">{item.description}</span>
              <span class="row-sub">
                Todo dia {item.dayOfMonth} ·{' '}
                {item.kind === 'expense' ? 'Conta fixa' : 'Entrada fixa'}
              </span>
            </span>
            <span class={`row-amount num tone-${item.kind}`}>{formatDisplay(item.amount)}</span>
          </button>
        ))
      )}

      {editing && (
        <RecurringSheet
          item={editing === 'new' ? undefined : editing}
          defaultMonth={month}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
