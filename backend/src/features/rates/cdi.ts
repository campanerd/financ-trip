import { addDays, daysBetween, type IsoDate } from '../../shared/iso-date';

// CDI em % ao ano a partir de um dia; vale até o ponto seguinte
export type CdiPoint = {
  readonly from: IsoDate;
  readonly percent: number;
};

// O CDI ao longo do tempo, do mais antigo para o mais novo. Só guarda os dias em que ele mudou
// (umas oito vezes por ano), para o rendimento de cada época usar a taxa daquela época.
export type CdiHistory = {
  // Desde quando o histórico foi pedido: antes disso não se sabe a taxa
  readonly since: IsoDate;
  readonly points: readonly CdiPoint[];
  // Quando foi buscado (data e hora ISO)
  readonly fetchedAt: string;
};

// Quem busca o histórico (o Banco Central, um provedor falso nos testes...)
export interface CdiProvider {
  getSince(since: IsoDate): Promise<CdiHistory>;
}

// Onde o último histórico fica guardado, para o app funcionar sem internet
export interface CdiCache {
  load(): CdiHistory | undefined;
  save(history: CdiHistory): void;
}

// Tira os dias seguidos com a mesma taxa
export function compressCdi(points: readonly CdiPoint[]): CdiPoint[] {
  return [...points]
    .sort((a, b) => a.from.localeCompare(b.from))
    .filter((point, index, sorted) => index === 0 || point.percent !== sorted[index - 1].percent);
}

// A taxa mais recente, em % ao ano
export function latestCdi(history: CdiHistory | undefined): number | undefined {
  return history?.points[history.points.length - 1]?.percent;
}

export type CdiPeriod = { readonly days: number; readonly percent: number };

// Divide um período pelas taxas que valeram nele. Antes do primeiro ponto vale a taxa dele.
export function cdiPeriods(history: CdiHistory, from: IsoDate, to: IsoDate): CdiPeriod[] {
  const { points } = history;
  const periods: CdiPeriod[] = [];
  points.forEach((point, index) => {
    const start = index === 0 || point.from < from ? from : point.from;
    const next = points[index + 1]?.from;
    const end = next !== undefined && next < to ? next : to;
    if (start < end) {
      periods.push({ days: daysBetween(start, end), percent: point.percent });
    }
  });
  return periods;
}

// O Banco Central entrega no máximo 10 anos por consulta
const MAX_HISTORY_DAYS = 3640;

export function oldestCdiDate(today: IsoDate): IsoDate {
  return addDays(today, -MAX_HISTORY_DAYS);
}
