// O que a tela da meta passa para o cartão do plano (da viagem ou de um bem)
export type PlanCardProps = {
  // Abrir já recolhido, mostrando só o resumo
  startCollapsed: boolean;
  // Chamado quando a pessoa recolhe o plano
  onCollapse: () => void;
};
