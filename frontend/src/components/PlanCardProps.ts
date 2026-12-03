import type { CollapsibleCardProps } from './CollapsibleCard';

// O que a tela da meta decide sobre o cartão do plano (da viagem ou de um bem): se abre recolhido,
// se fecha só pelo botão Confirmar e o que fazer quando ele é fechado
export type PlanCardProps = Pick<
  CollapsibleCardProps,
  'startCollapsed' | 'confirmLabel' | 'onCollapse'
>;
