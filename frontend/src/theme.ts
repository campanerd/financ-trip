import { effect } from '@preact/signals';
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

// Cada tipo de meta tem a sua cor: o atributo troca os tokens (tokens.css, [data-goal])
// e as metas theme-color pintam a barra do celular da mesma cor do topo
export function applyGoalTheme(type: GoalChoice): void {
  document.documentElement.dataset.goal = type;
  const colors = statusBarColors[type];
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.content = meta.media.includes('dark') ? colors.dark : colors.light;
  });
}

// Aplica já na abertura (antes de desenhar, sem piscar o azul) e a cada troca de tipo
export function followGoalTheme(): () => void {
  return effect(() => applyGoalTheme(goalType.value));
}
