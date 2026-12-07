import { CATEGORY_LABELS, categoryTotals, format, type YearMonth } from '@financ-trip/backend';
import { ledgerWithFuture, totalsToDisplay } from '../state/store';

const groups = [
  { kind: 'expense', title: 'Saídas', tone: 'expense' },
  { kind: 'income', title: 'Entradas', tone: 'income' },
] as const;

// Na aba Mês: quanto saiu e entrou em cada categoria, da maior para a menor
export function CategoryCard({ month }: { month: YearMonth }) {
  const transactions = ledgerWithFuture.value;
  const lists = groups
    .map((group) => {
      const rows = categoryTotals(transactions, month, group.kind).map((item) => ({
        key: item.category ?? 'none',
        label: item.category ? CATEGORY_LABELS[item.category] : 'Sem categoria',
        uncategorized: item.category === undefined,
        value: totalsToDisplay(item.totals),
      }));
      // Maior primeiro; "Sem categoria" fica sempre no fim
      rows.sort(
        (a, b) =>
          Number(a.uncategorized) - Number(b.uncategorized) ||
          (b.value?.cents ?? 0) - (a.value?.cents ?? 0),
      );
      return { ...group, rows };
    })
    .filter((group) => group.rows.length > 0);

  if (lists.length === 0) {
    return null;
  }

  return (
    <section class="card rise" aria-label="Por categoria">
      <h2 class="card-title">Por categoria</h2>
      {lists.map((group) => {
        const max = Math.max(1, ...group.rows.map((row) => row.value?.cents ?? 0));
        return (
          <div key={group.kind} class="category-group" aria-label={group.title}>
            <h3 class="list-group-title">{group.title}</h3>
            <ol class="bars category-bars">
              {group.rows.map((row) => (
                <li key={row.key} class="bar-row">
                  <span class="bar-label">{row.label}</span>
                  <span class="bar-track">
                    <span
                      class="bar-fill"
                      data-tone={group.tone}
                      style={{ width: `${((row.value?.cents ?? 0) / max) * 100}%` }}
                    />
                  </span>
                  <span class="bar-value num">{row.value ? format(row.value) : '—'}</span>
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </section>
  );
}
