import { DomainError } from '../../shared/domain-error';
import type { TransactionKind } from './transaction';

// Categorias fixas de saídas e entradas. "Guardar" não tem categoria: vai sempre para a caixinha.
export const EXPENSE_CATEGORIES = [
  'housing',
  'food',
  'transport',
  'leisure',
  'health',
  'bills',
  'other',
] as const;
export const INCOME_CATEGORIES = ['salary', 'freelance', 'gift', 'yield', 'other'] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type Category = ExpenseCategory | IncomeCategory;

export const CATEGORY_LABELS: Readonly<Record<Category, string>> = {
  housing: 'Moradia',
  food: 'Comida',
  transport: 'Transporte',
  leisure: 'Lazer',
  health: 'Saúde',
  bills: 'Contas',
  other: 'Outros',
  salary: 'Salário',
  freelance: 'Freela',
  gift: 'Presente',
  yield: 'Rendimento',
};

export function categoriesFor(kind: TransactionKind): readonly Category[] {
  if (kind === 'income') {
    return INCOME_CATEGORIES;
  }
  return kind === 'expense' ? EXPENSE_CATEGORIES : [];
}

export function isCategoryOf(kind: TransactionKind, value: unknown): value is Category {
  return categoriesFor(kind).includes(value as Category);
}

// Ao criar: uma categoria que não é do tipo (ex.: "Salário" numa saída) é erro
export function checkCategory(kind: TransactionKind, category: Category | undefined): void {
  if (category !== undefined && !isCategoryOf(kind, category)) {
    throw new DomainError('A categoria não combina com o tipo do lançamento.');
  }
}

// Ao ler dados salvos: categoria estranha é descartada, sem perder o lançamento
export function readCategory(kind: TransactionKind, raw: unknown): Category | undefined {
  return isCategoryOf(kind, raw) ? raw : undefined;
}

// Descrição em branco vira o nome da categoria; sem categoria, o texto padrão de cada lugar
export function describe(
  description: string | undefined,
  category: Category | undefined,
  fallback: string,
): string {
  return description?.trim() || (category ? CATEGORY_LABELS[category] : fallback);
}
