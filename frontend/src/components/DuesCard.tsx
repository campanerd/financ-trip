import { type DueItem, duesOfMonth, expectedTotals, type YearMonth } from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { formatShortDate } from '../format';
import { appData, duesOf, formatDisplay, formatTotals, today } from '../state/store';
import { DueActionSheet } from './DueActionSheet';
import { Icon } from './Icon';
import { PlannedSheet } from './PlannedSheet';

// Na aba Mês: o que ainda vai entrar ou sair no mês. Tocar abre as opções (dá para confirmar antes).
export function DuesCard({ month }: { month: YearMonth }) {
  const data = appData.value;
  const todayDate = today();
  const items = duesOfMonth(duesOf(data), data.transactions, month);
  const expected = expectedTotals(items);
  const [open, setOpen] = useState<DueItem | null>(null);
  const [creating, setCreating] = useState(false);
  const defaultDate = todayDate.startsWith(month) ? todayDate : `${month}-01`;

  return (
    <section class="card list-card rise" aria-label="Previsto no mês">
      <div class="card-head card-head-padded">
        <h2 class="card-title">Previsto no mês</h2>
        <button type="button" class="chip-button" onClick={() => setCreating(true)}>
          <Icon name="plus" size={16} />
          Previsão
        </button>
      </div>

      {items.length === 0 ? (
        <p class="list-empty">
          Nada previsto. Registre aqui o que vai entrar ou sair até uma data, como um freela.
        </p>
      ) : (
        <>
          {items.map((item) => (
            <button key={item.key} type="button" class="row" onClick={() => setOpen(item)}>
              <span class="row-icon row-icon-outline" data-kind={item.kind}>
                <Icon name={item.kind === 'income' ? 'income' : 'expense'} size={20} />
              </span>
              <span class="row-main">
                <span class="row-title">{item.description}</span>
                <span class="row-sub">
                  {item.origin === 'recurring' ? 'Fixo' : 'Previsão'} · até{' '}
                  {formatShortDate(item.dueDate)}
                  {item.dueDate <= todayDate && <span class="tag">venceu</span>}
                </span>
              </span>
              <span class={`row-amount num tone-${item.kind}`}>{formatDisplay(item.amount)}</span>
            </button>
          ))}
          <p class="list-footnote">
            A receber <strong class="num">{formatTotals(expected.income)}</strong> · A pagar{' '}
            <strong class="num">{formatTotals(expected.expenses)}</strong>
          </p>
        </>
      )}

      {open && <DueActionSheet item={open} onClose={() => setOpen(null)} />}
      {creating && <PlannedSheet defaultDate={defaultDate} onClose={() => setCreating(false)} />}
    </section>
  );
}
