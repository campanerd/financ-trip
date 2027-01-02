import { effect } from '@preact/signals';
import { newYearParty } from './newYear';
import { type GoalChoice, goalType } from './state/store';

// Cor da barra do celular em cada tipo de meta: o fim do degradê do topo, no claro e no escuro
// Sem tipo escolhido, o app fica com o azul de sempre (o da viagem)
export const statusBarColors: Record<GoalChoice, { light: string; dark: string }> = {
  unchosen: { light: '#0e2a66', dark: '#060d20' },
  trip: { light: '#0e2a66', dark: '#060d20' },
  car: { light: '#2a1872', dark: '#0f0828' },
  property: { light: '#06434a', dark: '#021a1d' },
  other: { light: '#561233', dark: '#1f0711' },
};

// Na festa de ano novo, a noite do topo vale para qualquer meta
export const partyStatusBarColor = '#060913';

// Cada tipo de meta tem a sua cor: o atributo troca os tokens (tokens.css, [data-goal])
// e as metas theme-color pintam a barra do celular da mesma cor do topo
// Durante a festa, [data-season] troca os tokens por cima dos da meta
export function applyGoalTheme(type: GoalChoice, party = false): void {
  const { dataset } = document.documentElement;
  dataset.goal = type;
  if (party) {
    dataset.season = 'new-year';
  } else {
    delete dataset.season;
  }
  const colors = statusBarColors[type];
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const usual = meta.media.includes('dark') ? colors.dark : colors.light;
    meta.content = party ? partyStatusBarColor : usual;
  });
}

// Aplica já na abertura (antes de desenhar, sem piscar o azul), a cada troca de tipo e quando a festa
// começa ou termina
export function followGoalTheme(): () => void {
  return effect(() => applyGoalTheme(goalType.value, newYearParty.value !== undefined));
}
