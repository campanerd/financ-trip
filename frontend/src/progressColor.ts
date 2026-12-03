// Cor do anel da meta conforme o progresso: do vermelho (0%), passando pelo amarelo (50%), até o
// verde (100%), num degradê contínuo. Tons claros, para ler bem sobre o fundo escuro do topo em
// qualquer tipo de meta.
const RED_HUE = 0;
const GREEN_HUE = 120;

// As duas pontas do degradê do anel, no mesmo tom: uma mais clara e a cor de base
export type RingColors = {
  readonly light: string;
  readonly base: string;
};

// Tom (matiz HSL) do progresso: 0 é vermelho, 60 é amarelo e 120 é verde
export function progressHue(progress: number): number {
  const clamped = Math.min(1, Math.max(0, progress));
  return Math.round(RED_HUE + (GREEN_HUE - RED_HUE) * clamped);
}

export function ringColors(progress: number): RingColors {
  const hue = progressHue(progress);
  return { light: `hsl(${hue} 90% 76%)`, base: `hsl(${hue} 85% 62%)` };
}
