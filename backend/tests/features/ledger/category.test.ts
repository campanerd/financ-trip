import { describe, expect, it } from 'vitest';
import { createPlannedEntry, parsePlannedEntry } from '../../../src/features/dues/planned-entry';
import { createRecurringItem, parseRecurringItem } from '../../../src/features/dues/recurring-item';
import {
  CATEGORY_LABELS,
  categoriesFor,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  isCategoryOf,
} from '../../../src/features/ledger/category';
import { categoryTotals } from '../../../src/features/ledger/month-summary';
import { createTransaction, parseTransaction } from '../../../src/features/ledger/transaction';
import { DomainError } from '../../../src/shared/domain-error';
import { money } from '../../../src/shared/money';

describe('categories', () => {
  it('has its own list for expenses and for income, and none for saving', () => {
    expect(categoriesFor('expense')).toEqual(EXPENSE_CATEGORIES);
    expect(categoriesFor('income')).toEqual(INCOME_CATEGORIES);
    expect(categoriesFor('saving')).toEqual([]);
    expect(EXPENSE_CATEGORIES.map((c) => CATEGORY_LABELS[c])).toEqual([
      'Moradia',
      'Comida',
      'Transporte',
      'Lazer',
      'Saúde',
      'Contas',
      'Outros',
    ]);
    expect(INCOME_CATEGORIES.map((c) => CATEGORY_LABELS[c])).toEqual([
      'Salário',
      'Freela',
      'Presente',
      'Rendimento',
      'Outros',
    ]);
  });

  it('knows which kind each category belongs to', () => {
    expect(isCategoryOf('expense', 'food')).toBe(true);
    expect(isCategoryOf('income', 'food')).toBe(false);
    expect(isCategoryOf('income', 'other')).toBe(true);
    expect(isCategoryOf('saving', 'other')).toBe(false);
  });
});

describe('transaction with a category', () => {
  const base = {
    id: 't1',
    kind: 'expense' as const,
    amount: money(5000, 'BRL'),
    date: '2026-12-07',
  };

  it('keeps the category and the free description', () => {
    expect(createTransaction({ ...base, category: 'food', description: 'Mercado' })).toMatchObject({
      category: 'food',
      description: 'Mercado',
    });
  });

  it('uses the category name when the description is left blank', () => {
    expect(createTransaction({ ...base, category: 'food' }).description).toBe('Comida');
    expect(createTransaction(base).description).toBe('Saída');
  });

  it('rejects a category of the other kind', () => {
    expect(() => createTransaction({ ...base, category: 'salary' })).toThrow(DomainError);
    expect(() =>
      createTransaction({ ...base, kind: 'saving', category: 'other', description: 'x' }),
    ).toThrow(DomainError);
  });

  it('loads old transactions without a category and drops a broken one', () => {
    expect(parseTransaction({ ...base, description: 'Mercado' }).category).toBeUndefined();
    const broken = parseTransaction({ ...base, description: 'Mercado', category: 'salary' });
    expect(broken.category).toBeUndefined();
    expect(broken.description).toBe('Mercado');
    expect(parseTransaction({ ...base, description: '', category: 'food' })).toMatchObject({
      category: 'food',
    });
  });
});

describe('planned and recurring entries with a category', () => {
  it('keep the category, and use its name when there is no description', () => {
    const planned = createPlannedEntry({
      id: 'p1',
      kind: 'income',
      amount: money(20000, 'BRL'),
      dueDate: '2026-12-07',
      category: 'freelance',
    });
    const recurring = createRecurringItem({
      id: 'r1',
      kind: 'expense',
      amount: money(150000, 'BRL'),
      dayOfMonth: 5,
      startMonth: '2026-12',
      category: 'housing',
    });

    expect(planned).toMatchObject({ category: 'freelance', description: 'Freela' });
    expect(recurring).toMatchObject({ category: 'housing', description: 'Moradia' });
    expect(parsePlannedEntry(JSON.parse(JSON.stringify(planned)))).toEqual(planned);
    expect(parseRecurringItem(JSON.parse(JSON.stringify(recurring)))).toEqual(recurring);
  });

  it('reject a category of the other kind', () => {
    expect(() =>
      createRecurringItem({
        id: 'r1',
        kind: 'income',
        amount: money(100, 'BRL'),
        dayOfMonth: 5,
        startMonth: '2026-12',
        category: 'housing',
      }),
    ).toThrow(DomainError);
  });
});

describe('categoryTotals', () => {
  const spent = (id: string, cents: number, date: string, category?: 'food' | 'leisure') =>
    createTransaction({ id, kind: 'expense', amount: money(cents, 'BRL'), date, category });

  it('adds up the month by category, leaving the uncategorized ones last', () => {
    const list = [
      spent('a', 1000, '2026-12-01'),
      spent('b', 3000, '2026-12-02', 'food'),
      spent('c', 2000, '2026-12-03', 'leisure'),
      spent('d', 500, '2026-12-04', 'food'),
      spent('e', 9999, '2026-11-30', 'food'),
      createTransaction({
        id: 'f',
        kind: 'income',
        amount: money(100000, 'BRL'),
        date: '2026-12-05',
        category: 'salary',
      }),
    ];

    expect(categoryTotals(list, '2026-12', 'expense')).toEqual([
      { category: 'food', totals: { BRL: 3500, EUR: 0 } },
      { category: 'leisure', totals: { BRL: 2000, EUR: 0 } },
      { category: undefined, totals: { BRL: 1000, EUR: 0 } },
    ]);
    expect(categoryTotals(list, '2026-12', 'income')).toEqual([
      { category: 'salary', totals: { BRL: 100000, EUR: 0 } },
    ]);
  });
});
