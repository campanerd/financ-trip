import { newYearParty, newYearSeason, setNewYearWanted } from '../newYear';
import { type Choice, ChoiceRow } from './ChoiceRow';

const SWITCH: readonly Choice<'off' | 'on'>[] = [
  { value: 'off', label: 'Desligado' },
  { value: 'on', label: 'Ligado' },
];

// Em Ajustes, só na época da festa: liga e desliga as cores de ano novo
export function NewYearThemeCard() {
  if (!newYearSeason.value) {
    return null;
  }
  return (
    <section class="card rise" aria-label="Tema de ano novo">
      <h2 class="card-title">Tema de ano novo</h2>
      <ChoiceRow
        label="Tema de ano novo"
        options={SWITCH}
        value={newYearParty.value ? 'on' : 'off'}
        onChange={(value) => setNewYearWanted(value === 'on')}
      />
      <p class="card-note new-year-hint">Vai embora sozinho depois de 6 de janeiro.</p>
    </section>
  );
}
