import {
  addMonths,
  CATEGORY_LABELS,
  format,
  type InstallmentPurchase,
  installmentOf,
  type Money,
  summarizeMonth,
  type Transaction,
  transactionsOfMonth,
  yearMonthOf,
} from '@financ-trip/backend';
import { useState } from 'preact/hooks';
import { CategoryCard } from '../components/CategoryCard';
import { DuesCard } from '../components/DuesCard';
import { Icon, type IconName } from '../components/Icon';
import { RecurringCard } from '../components/RecurringCard';
import { TransactionSheet } from '../components/TransactionSheet';
import { formatDayLabel, formatMonthLabel } from '../format';
import { goalLabels, goalNameOf } from '../goalLabels';
import {
  appData,
  formatTotals,
  goalType,
  ledgerWithFuture,
  selectedMonth,
  today,
  toDisplay,
  totalsToDisplay,
} from '../state/store';

const kindIcons: Record<Transaction['kind'], IconName> = {
  income: 'income',
  expense: 'expense',
  saving: 'saving',
  withdrawal: 'withdraw',
};

export function toneOf(value: Money | undefined): string {
  if (!value || value.cents === 0) {
    return '';
  }
  return value.cents > 0 ? 'tone-positive' : 'tone-negative';
}

// Agrupa os lançamentos (já ordenados) por dia
function byDay(items: Transaction[]): { date: string; items: Transaction[] }[] {
  const groups: { date: string; items: Transaction[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.date === item.date) {
      last.items.push(item);
    } else {
      groups.push({ date: item.date, items: [item] });
    }
  }
  return groups;
}

export function MonthPage() {
  const month = selectedMonth.value;
  const todayDate = today();
  // Com as parcelas das compras parceladas, inclusive as de meses que ainda vão chegar
  const transactions = ledgerWithFuture.value;
  const summary = summarizeMonth(transactions, month);
  const items = transactionsOfMonth(transactions, month);
  const result = totalsToDisplay(summary.result);
  // null = folha fechada; 'new' = novo lançamento
  // A parcela de uma compra parcelada abre a compra inteira
  const [editing, setEditing] = useState<
    { transaction?: Transaction; purchase?: InstallmentPurchase } | 'new' | null
  >(null);
  const open = (item: Transaction) => {
    const installment = installmentOf(item);
    const purchase = installment
      ? appData.value.installmentPurchases.find((entry) => entry.id === installment.purchaseId)
      : undefined;
    if (installment && !purchase) {
      return;
    }
    setEditing(installment ? { purchase } : { transaction: item });
  };
  const defaultDate = yearMonthOf(todayDate) === month ? todayDate : `${month}-01`;

  return (
    <>
      <section class="card rise">
        <div class="month-nav">
          <button
            type="button"
            class="icon-button"
            aria-label="Mês anterior"
            onClick={() => (selectedMonth.value = addMonths(month, -1))}
          >
            <Icon name="chevron-left" size={22} />
          </button>
          <h2 class="month-nav-label">{formatMonthLabel(month)}</h2>
          <button
            type="button"
            class="icon-button"
            aria-label="Próximo mês"
            onClick={() => (selectedMonth.value = addMonths(month, 1))}
          >
            <Icon name="chevron-right" size={22} />
          </button>
        </div>

        <p class="balance-label">Sobrou no mês</p>
        <p class={`balance-value num ${toneOf(result)}`}>{result ? format(result) : '—'}</p>

        <div class="stats">
          <div class="stat">
            <span class="stat-label">Entradas</span>
            <span class="stat-value num tone-positive">{formatTotals(summary.income)}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Saídas</span>
            <span class="stat-value num tone-negative">{formatTotals(summary.expenses)}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Guardado</span>
            <span class="stat-value num tone-saving">{formatTotals(summary.saved)}</span>
          </div>
        </div>
      </section>

      {items.length === 0 ? (
        <section class="card rise">
          <div class="empty-state">
            <div class="empty-state-icon">
              <Icon name="month" size={28} />
            </div>
            <h2 class="empty-state-title">Nenhum lançamento neste mês</h2>
            <p class="empty-state-text">
              Toque no + para registrar uma entrada, uma saída ou o que guardou{' '}
              {goalLabels[goalType.value].saveFor}.
            </p>
          </div>
        </section>
      ) : (
        <section class="card list-card rise" aria-label="Lançamentos do mês">
          {byDay(items).map((group) => (
            <div key={group.date} class="list-group">
              <h3 class="list-group-title">{formatDayLabel(group.date, todayDate)}</h3>
              {group.items.map((item) => (
                <TransactionRow key={item.id} item={item} onOpen={() => open(item)} />
              ))}
            </div>
          ))}
        </section>
      )}

      <CategoryCard month={month} />
      <DuesCard month={month} />
      <RecurringCard month={month} />

      <button
        type="button"
        class="fab"
        aria-label="Novo lançamento"
        onClick={() => setEditing('new')}
      >
        <Icon name="plus" size={28} />
      </button>

      {editing && (
        <TransactionSheet
          transaction={editing === 'new' ? undefined : editing.transaction}
          purchase={editing === 'new' ? undefined : editing.purchase}
          defaultDate={defaultDate}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function TransactionRow({ item, onOpen }: { item: Transaction; onOpen: () => void }) {
  const shown = toDisplay(item.amount);
  // O resgate volta para o mês: soma, como uma entrada
  const sign = item.kind === 'income' || item.kind === 'withdrawal' ? '+' : '−';
  const goal = item.goalId
    ? appData.value.goals.find((each) => each.id === item.goalId)
    : undefined;
  const goalName = goal ? goalNameOf(goal, appData.value.trip.destination) : undefined;
  // A categoria aparece embaixo quando a descrição não é ela mesma
  const category =
    item.category && item.description !== CATEGORY_LABELS[item.category]
      ? ` · ${CATEGORY_LABELS[item.category]}`
      : '';
  const subtitle =
    item.kind === 'income'
      ? `Entrada${category}`
      : item.kind === 'expense'
        ? `${installmentOf(item) ? 'Parcela' : 'Saída'}${category}`
        : item.kind === 'withdrawal'
          ? `Resgate${goalName ? ` · ${goalName}` : ''}`
          : item.external
            ? `Caixinha · já guardado${goalName ? ` · ${goalName}` : ''}`
            : goalName && appData.value.goals.length > 1
              ? `Caixinha · ${goalName}`
              : goalLabels[goalType.value].fund;

  return (
    <button type="button" class="row" onClick={onOpen}>
      <span class="row-icon" data-kind={item.kind}>
        <Icon name={kindIcons[item.kind]} size={20} />
      </span>
      <span class="row-main">
        <span class="row-title">{item.description}</span>
        <span class="row-sub">{subtitle}</span>
      </span>
      <span class={`row-amount num tone-${item.kind}`}>
        {sign} {format(shown ?? item.amount)}
        {shown && shown.currency !== item.amount.currency && (
          <small>
            {sign} {format(item.amount)}
          </small>
        )}
      </span>
    </button>
  );
}
