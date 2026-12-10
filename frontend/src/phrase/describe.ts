import {
  CATEGORY_LABELS,
  format,
  type IsoDate,
  money,
  phraseDate,
  type ReadItem,
  type TransactionKind,
} from '@financ-trip/backend';
import { formatDayLabel } from '../format';
import type { PhraseEntry } from './reply';

// Como mostrar na tela o que o código leu da frase

export const KIND_LABELS: Readonly<Record<TransactionKind, string>> = {
  expense: 'Saída',
  income: 'Entrada',
  saving: 'Guardar',
  withdrawal: 'Resgatar',
};

export const amountText = (cents: number): string => format(money(cents, 'BRL'));

// A data que a frase quer dizer, escrita para a pessoa conferir ("Ontem", "quarta, 9 de dezembro")
export function itemDay(item: ReadItem, today: IsoDate): string {
  return formatDayLabel(phraseDate(item, today), today);
}

// "R$ 150,00 · Saída · previsão para quarta, 9 de dezembro · Contas"
export function describeItem(item: ReadItem, today: IsoDate): string {
  const day = itemDay(item, today);
  return [
    amountText(item.cents),
    item.kind ? KIND_LABELS[item.kind] : 'tipo a escolher',
    item.when === 'future' ? `previsão para ${day.toLowerCase()}` : day,
    item.category ? CATEGORY_LABELS[item.category] : 'sem categoria',
  ].join(' · ');
}

// O código e a IA acharam exatamente os mesmos valores, em qualquer ordem?
export function sameAmounts(items: readonly ReadItem[], entries: readonly PhraseEntry[]): boolean {
  if (items.length !== entries.length) {
    return false;
  }
  const fromCode = items.map((item) => item.cents).sort((a, b) => a - b);
  const fromAi = entries
    .map((entry) => (entry.amount === null ? Number.NaN : Math.round(entry.amount * 100)))
    .sort((a, b) => a - b);
  return fromCode.every((cents, index) => cents === fromAi[index]);
}
