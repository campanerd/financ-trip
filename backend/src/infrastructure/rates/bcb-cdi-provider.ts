import {
  type CdiHistory,
  type CdiPoint,
  type CdiProvider,
  compressCdi,
} from '../../features/rates/cdi';
import type { FetchJson } from '../../features/rates/rate-provider';
import type { Clock } from '../../shared/clock';
import { DomainError } from '../../shared/domain-error';
import { addDays, type IsoDate, isIsoDate } from '../../shared/iso-date';
import { isRecord } from '../../shared/parse';

// Série 4389 do Banco Central: CDI em % ao ano, um valor por dia útil
const BASE_URL = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados?formato=json';

// Pede alguns dias a mais para trás: num período só de fim de semana e feriado a série não tem
// nenhum valor e a consulta falha. Também dá a taxa que já valia no primeiro dia.
const EXTRA_DAYS = 10;

const toBrazilian = (date: IsoDate) => date.split('-').reverse().join('/');

export class BcbCdiProvider implements CdiProvider {
  private readonly fetchJson: FetchJson;
  private readonly clock: Clock;

  constructor(fetchJson: FetchJson, clock: Clock) {
    this.fetchJson = fetchJson;
    this.clock = clock;
  }

  async getSince(since: IsoDate): Promise<CdiHistory> {
    const from = encodeURIComponent(toBrazilian(addDays(since, -EXTRA_DAYS)));
    const body = await this.fetchJson(`${BASE_URL}&dataInicial=${from}`);
    const points = Array.isArray(body) ? body.map(readPoint).filter((point) => !!point) : [];
    if (points.length === 0) {
      throw new DomainError('O Banco Central devolveu um CDI inválido.');
    }
    return { since, points: compressCdi(points), fetchedAt: this.clock().toISOString() };
  }
}

// Cada dia vem como { data: "15/12/2026", valor: "13.65" }
function readPoint(raw: unknown): CdiPoint | undefined {
  if (!isRecord(raw) || typeof raw.data !== 'string') {
    return undefined;
  }
  const from = raw.data.split('/').reverse().join('-');
  const percent = Number(raw.valor);
  return isIsoDate(from) && Number.isFinite(percent) && percent > 0 ? { from, percent } : undefined;
}
