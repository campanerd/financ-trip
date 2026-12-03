// Plano que a pessoa confirma depois de preencher (o da viagem ou o de um bem)
export type ConfirmablePlan = {
  readonly confirmed: boolean;
};

// "Confirmar" no plano: daí em diante ele fica recolhido no fim da tela da meta
export function confirmPlan<T extends ConfirmablePlan>(plan: T): T {
  return plan.confirmed ? plan : { ...plan, confirmed: true };
}

// Algo do plano mudou: ele precisa ser confirmado de novo
export function unconfirmPlan<T extends ConfirmablePlan>(plan: T): T {
  return plan.confirmed ? { ...plan, confirmed: false } : plan;
}

// Lê a confirmação salva. Dados de antes da versão 5 não têm o campo: um plano que já tinha algo
// preenchido conta como confirmado, para não voltar a abrir no topo para quem já usava o app.
export function readConfirmed(raw: unknown, planFilled: boolean): boolean {
  return typeof raw === 'boolean' ? raw : planFilled;
}
