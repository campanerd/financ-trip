import { addDays, daysBetween, type IsoDate } from './iso-date';
import type { Currency } from './money';

// Planilha sem depender do formato do arquivo: quem monta as abas não sabe o que é um .xlsx, e quem
// grava o .xlsx não sabe o que é uma meta.

// Como a célula aparece. Dinheiro usa o código da moeda.
export type CellFormat = 'text' | 'integer' | 'percent' | 'date' | 'month' | Currency;

// Datas vão como texto ISO ("2026-12-28", ou "2026-12" num mês); dinheiro, em unidades (12.5)
export type Cell = {
  readonly value: string | number;
  readonly format: CellFormat;
};

export type SheetColumn = {
  readonly title: string;
  // Largura em caracteres
  readonly width: number;
  // Coluna de uso do app (identificadores), que não aparece
  readonly hidden?: boolean;
};

export type Sheet = {
  readonly name: string;
  readonly hidden?: boolean;
  readonly columns: readonly SheetColumn[];
  readonly rows: readonly (readonly (Cell | undefined)[])[];
};

// O que se lê de volta: valores crus, porque o arquivo não diz o que cada número significa
export type CellValue = string | number | boolean | undefined;

export type SheetRow = {
  // Número da linha como aparece no Excel, para dizer onde está um erro
  readonly number: number;
  readonly values: readonly CellValue[];
};

export type SheetContent = {
  readonly name: string;
  readonly rows: readonly SheetRow[];
};

// O Excel guarda datas como dias contados a partir de 30/12/1899
const EPOCH: IsoDate = '1899-12-30';

export function dateToSerial(date: IsoDate): number {
  return daysBetween(EPOCH, date);
}

export function serialToDate(serial: number): IsoDate {
  return addDays(EPOCH, Math.floor(serial));
}
