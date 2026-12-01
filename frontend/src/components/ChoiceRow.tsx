export type Choice<T extends string> = {
  value: T;
  label: string;
  // Cor do item marcado (income, expense, saving)
  tone?: string;
};

type Props<T extends string> = {
  label: string;
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  compact?: boolean;
};

// Grupo de botões em que só um fica marcado (tipo, moeda...)
export function ChoiceRow<T extends string>({
  label,
  options,
  value,
  onChange,
  compact,
}: Props<T>) {
  return (
    <div
      class={compact ? 'choice-row choice-row-compact' : 'choice-row'}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          class="choice"
          data-tone={option.tone}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
