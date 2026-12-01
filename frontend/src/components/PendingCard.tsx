import { type DueItem, pendingDues } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { formatShortDate } from '../format';
import { appData, confirmDueItem, duesOf, formatDisplay, today } from '../state/store';
import { DueActionSheet } from './DueActionSheet';
import { Icon } from './Icon';

// No Resumo: o que já venceu e precisa de um "sim" (ou de outra data). Some quando não há nada.
export function PendingCard() {
  const data = appData.value;
  const todayDate = today();
  const items = pendingDues(duesOf(data), data.transactions, todayDate);
  const [open, setOpen] = useState<DueItem | null>(null);

  if (items.length === 0) {
    return null;
  }

  return (
    <section class="card pending-card rise" aria-label="Precisa de confirmação">
      <div class="card-head">
        <h2 class="card-title">Precisa de confirmação</h2>
        <span class="badge">{items.length}</span>
      </div>
      {items.map((item) => {
        const isIncome = item.kind === 'income';
        return (
          <div key={item.key} class="pending-row">
            <div class="pending-info">
              <span class="row-icon" data-kind={item.kind}>
                <Icon name={isIncome ? 'income' : 'expense'} size={20} />
              </span>
              <span class="row-main">
                <span class="row-title">{item.description}</span>
                <span class="row-sub">
                  {isIncome ? 'Você já recebeu?' : 'Você já pagou?'} ·{' '}
                  {item.dueDate === todayDate ? 'hoje' : formatShortDate(item.dueDate)}
                </span>
              </span>
              <span class={`row-amount num tone-${item.kind}`}>{formatDisplay(item.amount)}</span>
            </div>
            <div class="pending-actions">
              <button
                type="button"
                class="pill pill-primary"
                onClick={() => confirmDueItem(item, todayDate)}
              >
                <Icon name="check" size={18} />
                {isIncome ? 'Sim, recebi' : 'Sim, paguei'}
              </button>
              <button type="button" class="pill" onClick={() => setOpen(item)}>
                Outras opções
              </button>
            </div>
          </div>
        );
      })}
      {open && <DueActionSheet item={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
