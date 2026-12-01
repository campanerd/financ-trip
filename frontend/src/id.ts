// Identificador único para lançamentos e cadastros (o Safari do iPhone já tem randomUUID)
export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Mensagem para a tela a partir de um erro qualquer
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Algo deu errado. Tente de novo.';
}
