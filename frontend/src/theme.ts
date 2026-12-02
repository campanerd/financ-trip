import type { GoalType } from '@financ-trip/backend';
import { effect } from '@preact/signals';
import { goalType } from './state/store';

// Cor da barra do celular em cada tipo de meta: o fim do degradê do topo, no claro e no escuro
export const statusBarColors: Record<GoalType, { light: string; dark: string }> = {
  trip: { light: '#0e2a66', dark: '#060d20' },
  car: { light: '#2a1872', dark: '#0f0828' },
  property: { light: '#06434a', dark: '#021a1d' },
  other: { light: '#561233', dark: '#1f0711' },
};

// Cada tipo de meta tem a sua cor: o atributo troca os tokens (tokens.css, [data-goal])
// e as metas theme-color pintam a barra do celular da mesma cor do topo
export function applyGoalTheme(type: GoalType): void {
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
