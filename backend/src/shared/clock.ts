// Relógio injetável: nos testes entra um relógio fixo, no app o relógio do sistema
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();
