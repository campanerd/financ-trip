import {
  type Category,
  CATEGORY_LABELS,
  categoriesFor,
  isCategoryOf,
  type TransactionKind,
} from '@financ-trip/backend';

// A categoria escolhida só vale se combinar com o tipo marcado agora (trocar de saída para
// entrada não leva "Comida" junto)
export function categoryFor(
  kind: TransactionKind,
  category: Category | undefined,
): Category | undefined {
  return isCategoryOf(kind, category) ? category : undefined;
}

// Ao editar: descrição igual ao nome da categoria foi preenchida pelo app, então o campo começa vazio
export function typedDescription(description: string, category: Category | undefined): string {
  return category && description === CATEGORY_LABELS[category] ? '' : description;
}

type Props = {
  kind: TransactionKind;
  value: Category | undefined;
  onChange: (category: Category | undefined) => void;
};

// Categoria opcional, em botões; tocar de novo na marcada desmarca. "Guardar" não tem categoria.
export function CategoryField({ kind, value, onChange }: Props) {
  const options = categoriesFor(kind);
  if (options.length === 0) {
    return null;
  }
  const current = categoryFor(kind, value);
  return (
    <div class="field">
      <span class="field-label">Categoria</span>
      <div class="category-chips" role="group" aria-label="Categoria">
        {options.map((category) => (
          <button
            key={category}
            type="button"
            class="category-chip"
            aria-pressed={category === current}
            onClick={() => onChange(category === current ? undefined : category)}
          >
            {CATEGORY_LABELS[category]}
          </button>
        ))}
      </div>
    </div>
  );
}
