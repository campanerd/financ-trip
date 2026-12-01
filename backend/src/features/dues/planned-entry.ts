import { DomainError } from '../../shared/domain-error';
import { type IsoDate, isIsoDate } from '../../shared/iso-date';
import type { Money } from '../../shared/money';
import { isRecord, readMoney, readString } from '../../shared/parse';

export type DueKind = 'income' | 'expense';

// Um valor que deve entrar (ou sair) até uma data, ex.: "R$ 200 do freela até dia 7".
// Não entra no saldo até ser confirmado.
export type PlannedEntry = {
  readonly id: string;
  readonly kind: DueKind;
  readonly amount: Money;
  readonly dueDate: IsoDate;
  readonly description: string;
};

export type PlannedEntryInput = {
  id: string;
  kind: DueKind;
  amount: Money;
  dueDate: IsoDate;
  description?: string;
};

export function createPlannedEntry(input: PlannedEntryInput): PlannedEntry {
  if (!input.id) {
    throw new DomainError('A entrada prevista precisa de um identificador.');
  }
  if (input.kind !== 'income' && input.kind !== 'expense') {
    throw new DomainError('Tipo de previsão inválido.');
  }
  if (input.amount.cents <= 0) {
    throw new DomainError('O valor precisa ser maior que zero.');
  }
  if (!isIsoDate(input.dueDate)) {
    throw new DomainError('Data prevista inválida.');
  }
  return {
    id: input.id,
    kind: input.kind,
    amount: input.amount,
    dueDate: input.dueDate,
    description:
      input.description?.trim() ||
      (input.kind === 'income' ? 'Entrada prevista' : 'Saída prevista'),
  };
}

export function parsePlannedEntry(raw: unknown): PlannedEntry {
  if (!isRecord(raw)) {
    throw new DomainError('Entrada prevista inválida.');
  }
  return createPlannedEntry({
    id: readString(raw.id, 'id'),
    kind: raw.kind as DueKind,
    amount: readMoney(raw.amount, 'amount'),
    dueDate: readString(raw.dueDate, 'dueDate'),
    description: typeof raw.description === 'string' ? raw.description : '',
  });
}
