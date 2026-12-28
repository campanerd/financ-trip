import type { IconName } from './components/Icon';
import type { Goal, TripProgress } from '@financ-trip/backend';
import type { GoalChoice } from './state/store';

// Textos e ícone de cada tipo de meta: o app inteiro (aba, Resumo, botões) segue o tipo escolhido
export type GoalLabels = {
  // Nome do tipo nos botões de escolha
  option: string;
  // Nome da aba e título da tela
  tab: string;
  icon: IconName;
  subtitle: string;
  // Subtítulo do Resumo
  journey: string;
  // "o plano da viagem", "o plano do carro"...
  planOf: string;
  // Resumo: cartão da meta
  open: string;
  setup: string;
  setupHint: string;
  missing: string;
  // Tela da meta
  hero: string;
  fund: string;
  // "para a viagem", "para o carro"...
  saveFor: string;
  // Valor do bem (carro, imóvel, outra)
  valueLabel: string;
};

export const goalLabels: Record<GoalChoice, GoalLabels> = {
  // Antes de a pessoa escolher o tipo: textos neutros, só "Meta"
  unchosen: {
    option: 'Meta',
    tab: 'Meta',
    icon: 'flag',
    subtitle: 'Escolha a sua meta',
    journey: 'Rumo à meta',
    planOf: 'da meta',
    open: 'Escolher a meta',
    setup: 'Escolha a sua meta',
    setupHint: 'Viagem, carro, imóvel ou outra: comece por aqui.',
    missing: 'Falta para a meta',
    hero: 'Meta',
    fund: 'Caixinha da meta',
    saveFor: 'para a meta',
    valueLabel: 'Valor da meta',
  },
  trip: {
    option: 'Viagem',
    tab: 'Viagem',
    icon: 'trip',
    subtitle: 'Meta e caixinha',
    journey: 'Rumo à viagem',
    planOf: 'da viagem',
    open: 'Abrir a viagem',
    setup: 'Monte o plano da viagem',
    setupHint: 'Meses, gastos e reserva: a meta sai daí.',
    missing: 'Falta para a viagem',
    hero: 'Meta da viagem',
    fund: 'Caixinha da viagem',
    saveFor: 'para a viagem',
    valueLabel: 'Valor',
  },
  car: {
    option: 'Carro',
    tab: 'Carro',
    icon: 'car',
    subtitle: 'Meta e caixinha',
    journey: 'Rumo ao carro',
    planOf: 'do carro',
    open: 'Abrir o carro',
    setup: 'Monte o plano do carro',
    setupHint: 'Valor do carro e entrada: a meta sai daí.',
    missing: 'Falta para o carro',
    hero: 'Meta do carro',
    fund: 'Caixinha do carro',
    saveFor: 'para o carro',
    valueLabel: 'Valor do carro',
  },
  property: {
    option: 'Imóvel',
    tab: 'Imóvel',
    icon: 'home',
    subtitle: 'Meta e caixinha',
    journey: 'Rumo ao imóvel',
    planOf: 'do imóvel',
    open: 'Abrir o imóvel',
    setup: 'Monte o plano do imóvel',
    setupHint: 'Valor do imóvel e entrada: a meta sai daí.',
    missing: 'Falta para o imóvel',
    hero: 'Meta do imóvel',
    fund: 'Caixinha do imóvel',
    saveFor: 'para o imóvel',
    valueLabel: 'Valor do imóvel',
  },
  other: {
    option: 'Outra',
    tab: 'Meta',
    icon: 'flag',
    subtitle: 'Meta e caixinha',
    journey: 'Rumo à meta',
    planOf: 'da meta',
    open: 'Abrir a meta',
    setup: 'Monte o plano da meta',
    setupHint: 'Valor da meta e entrada: a meta sai daí.',
    missing: 'Falta para a meta',
    hero: 'Meta',
    fund: 'Caixinha da meta',
    saveFor: 'para a meta',
    valueLabel: 'Valor da meta',
  },
};

// Nome da meta na lista e no topo: o nome da meta livre, "Viagem para Lisboa", "Carro"...
export function goalNameOf(goal: Goal, destination: string | undefined): string {
  if (goal.type === 'other') {
    return goal.name ?? goalLabels.other.option;
  }
  if (goal.type === 'trip' && destination) {
    return `Viagem para ${destination}`;
  }
  return goalLabels[goal.type].option;
}

// Como a viagem está depois de começada: "Mês 2 de 6"
export function tripStageOf(progress: TripProgress): string {
  switch (progress.stage) {
    case 'upcoming':
      return 'Tudo pronto para a ida';
    case 'ongoing':
      return `Mês ${progress.month} de ${progress.months}`;
    case 'finished':
      return 'Viagem concluída';
  }
}

// Subtítulo do Resumo: numa viagem com destino, "Rumo a Bragança"; depois de começada, "Bragança"
export function journeyOf(
  type: GoalChoice,
  destination: string | undefined,
  started = false,
): string {
  if (type === 'trip' && started) {
    return destination ?? 'Viagem em andamento';
  }
  return type === 'trip' && destination ? `Rumo a ${destination}` : goalLabels[type].journey;
}
