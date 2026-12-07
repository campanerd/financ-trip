import { DomainError } from '../../shared/domain-error';
import {
  addMonths,
  dateInMonth,
  type IsoDate,
  isIsoDate,
  type YearMonth,
  yearMonthOf,
} from '../../shared/iso-date';
import { type Money, money } from '../../shared/money';
import { isRecord, readMoney, readNumber, readString } from '../../shared/parse';
import { type Category, checkCategory, describe, readCategory } from './category';
import { createTransaction, type Transaction } from './transaction';

// Compra parcelada, ex.: "geladeira de R$ 1.200 em 6x". Guarda a compra uma vez só; cada parcela
// vira uma saída no mês dela sozinha, sem pedir confirmação, no mesmo dia do mês da primeira.
export type InstallmentPurchase = {
  readonly id: string;
  // Valor total da compra; as parcelas somam exatamente ele
  readonly amount: Money;
  // Quantas parcelas
  readonly count: number;
  // Data da primeira parcela; as outras caem no mesmo dia dos meses seguintes
  readonly firstDate: IsoDate;
  readonly description: string;
  readonly category?: Category;
};

export type InstallmentPurchaseInput = {
  id: string;
  amount: Money;
  count: number;
  firstDate: IsoDate;
  description?: string;
  category?: Category;
};

export const MIN_INSTALLMENTS = 2;
export const MAX_INSTALLMENTS = 48;

export function createInstallmentPurchase(input: InstallmentPurchaseInput): InstallmentPurchase {
  if (!input.id) {
    throw new DomainError('A compra parcelada precisa de um identificador.');
  }
  if (input.amount.cents <= 0) {
    throw new DomainError('O valor precisa ser maior que zero.');
  }
  if (
    !Number.isInteger(input.count) ||
    input.count < MIN_INSTALLMENTS ||
    input.count > MAX_INSTALLMENTS
  ) {
    throw new DomainError(
      `O número de parcelas deve ficar entre ${MIN_INSTALLMENTS} e ${MAX_INSTALLMENTS}.`,
    );
  }
  if (input.amount.cents < input.count) {
    throw new DomainError('O valor é pequeno demais para tantas parcelas.');
  }
  if (!isIsoDate(input.firstDate)) {
    throw new DomainError('Data da primeira parcela inválida.');
  }
  checkCategory('expense', input.category);
  return {
    id: input.id,
    amount: input.amount,
    count: input.count,
    firstDate: input.firstDate,
    description: describe(input.description, input.category, 'Compra parcelada'),
    ...(input.category ? { category: input.category } : {}),
  };
}

export function parseInstallmentPurchase(raw: unknown): InstallmentPurchase {
  if (!isRecord(raw)) {
    throw new DomainError('Compra parcelada inválida.');
  }
  return createInstallmentPurchase({
    id: readString(raw.id, 'id'),
    amount: readMoney(raw.amount, 'amount'),
    count: readNumber(raw.count, 'count'),
    firstDate: readString(raw.firstDate, 'firstDate'),
    description: typeof raw.description === 'string' ? raw.description : '',
    category: readCategory('expense', raw.category),
  });
}

// Valor de cada parcela em centavos. Quando a divisão não é exata, os centavos que sobram vão um
// em cada nas primeiras parcelas: R$ 10,00 em 3x = 3,34 + 3,33 + 3,33.
export function installmentAmounts(totalCents: number, count: number): number[] {
  const base = Math.floor(totalCents / count);
  const remainder = totalCents - base * count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
}

// Chave de uma parcela; vai na saída gerada para saber de que compra e de que parcela ela é
export function installmentKey(purchaseId: string, number: number): string {
  return `installment:${purchaseId}:${number}`;
}

const KEY_PATTERN = /^installment:(.+):(\d+)$/;

// De que compra parcelada (e de que parcela) veio uma saída; undefined para lançamentos comuns
export function installmentOf(
  transaction: Transaction,
): { purchaseId: string; number: number } | undefined {
  const match = transaction.sourceKey?.match(KEY_PATTERN);
  return match ? { purchaseId: match[1]!, number: Number(match[2]) } : undefined;
}

// Mês da última parcela
export function lastInstallmentMonth(purchase: InstallmentPurchase): YearMonth {
  return addMonths(yearMonthOf(purchase.firstDate), purchase.count - 1);
}

// As parcelas de uma compra, como saídas: "Geladeira (2/6)", no mesmo dia do mês da primeira
// (em meses mais curtos, no último dia)
export function installmentTransactions(purchase: InstallmentPurchase): Transaction[] {
  const firstMonth = yearMonthOf(purchase.firstDate);
  const day = Number(purchase.firstDate.slice(8));
  return installmentAmounts(purchase.amount.cents, purchase.count).map((cents, index) => {
    const number = index + 1;
    const key = installmentKey(purchase.id, number);
    return createTransaction({
      id: key,
      kind: 'expense',
      amount: money(cents, purchase.amount.currency),
      date: dateInMonth(addMonths(firstMonth, index), day),
      description: `${purchase.description} (${number}/${purchase.count})`,
      category: purchase.category,
      sourceKey: key,
    });
  });
}

// Os lançamentos com as parcelas de todas as compras. Com `until`, só as parcelas até esse mês
// (inclusive): as dos meses seguintes ainda não entraram.
export function withInstallments(
  transactions: readonly Transaction[],
  purchases: readonly InstallmentPurchase[],
  until?: YearMonth,
): Transaction[] {
  const installments = purchases
    .flatMap(installmentTransactions)
    .filter((item) => until === undefined || yearMonthOf(item.date) <= until);
  return [...transactions, ...installments];
}
