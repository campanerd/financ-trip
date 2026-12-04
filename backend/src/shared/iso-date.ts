import type { Clock } from './clock';

// Datas do dia a dia sem fuso horário: "2026-12-07". Comparar como texto já dá a ordem certa.
export type IsoDate = string;
// Mês: "2026-12"
export type YearMonth = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(`${year}-${pad(month)}`);
}

export function isYearMonth(value: unknown): value is YearMonth {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value)) {
    return false;
  }
  const month = Number(value.slice(5));
  return month >= 1 && month <= 12;
}

// Hoje no horário do celular (não em UTC)
export function todayIso(clock: Clock): IsoDate {
  const now = clock();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function yearMonthOf(date: IsoDate): YearMonth {
  return date.slice(0, 7);
}

export function addMonths(month: YearMonth, amount: number): YearMonth {
  const [year, m] = month.split('-').map(Number);
  const index = year * 12 + (m - 1) + amount;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

// Quantos meses de `from` até `to` (0 quando são o mesmo mês)
export function monthsBetween(from: YearMonth, to: YearMonth): number {
  const [y1, m1] = from.split('-').map(Number);
  const [y2, m2] = to.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}

export function daysInMonth(month: YearMonth): number {
  const [year, m] = month.split('-').map(Number);
  return new Date(year, m, 0).getDate();
}

// Quantos dias de `from` até `to` (negativo quando `to` vem antes)
export function daysBetween(from: IsoDate, to: IsoDate): number {
  const toUtc = (date: IsoDate) => {
    const [year, month, day] = date.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

// Soma dias a uma data (negativo volta no tempo)
export function addDays(date: IsoDate, amount: number): IsoDate {
  const [year, month, day] = date.split('-').map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + amount));
  return `${result.getUTCFullYear()}-${pad(result.getUTCMonth() + 1)}-${pad(result.getUTCDate())}`;
}

// Dia da semana: 0 = domingo, 1 = segunda ... 6 = sábado
export function weekdayOf(date: IsoDate): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

// Dia do mês limitado ao último dia: dia 31 em fevereiro vira 28 (ou 29)
export function dateInMonth(month: YearMonth, day: number): IsoDate {
  const safeDay = Math.min(Math.max(1, Math.trunc(day)), daysInMonth(month));
  return `${month}-${pad(safeDay)}`;
}
