// Erro de regra de negócio. A mensagem pode ser mostrada ao usuário, por isso fica em português.
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainError';
  }
}
