import { type CdiCache, type CdiHistory, compressCdi } from '../../features/rates/cdi';
import { isIsoDate } from '../../shared/iso-date';
import { isRecord } from '../../shared/parse';
import type { KeyValueStore } from './key-value-store';

// Como a cotação, fica fora dos dados do usuário e do backup
const CDI_KEY = 'metatrip:cdi';

export class KeyValueCdiCache implements CdiCache {
  private readonly store: KeyValueStore;

  constructor(store: KeyValueStore) {
    this.store = store;
  }

  load(): CdiHistory | undefined {
    try {
      const raw: unknown = JSON.parse(this.store.getItem(CDI_KEY) ?? 'null');
      if (
        !isRecord(raw) ||
        !isIsoDate(raw.since) ||
        typeof raw.fetchedAt !== 'string' ||
        !Array.isArray(raw.points)
      ) {
        return undefined;
      }
      const points = raw.points.flatMap((point: unknown) =>
        isRecord(point) &&
        isIsoDate(point.from) &&
        typeof point.percent === 'number' &&
        Number.isFinite(point.percent) &&
        point.percent > 0
          ? [{ from: point.from, percent: point.percent }]
          : [],
      );
      return points.length > 0
        ? { since: raw.since, points: compressCdi(points), fetchedAt: raw.fetchedAt }
        : undefined;
    } catch {
      // Ilegível: é só buscar outra vez
      return undefined;
    }
  }

  // Sem espaço no aparelho, o CDI só é buscado de novo na próxima abertura
  save(history: CdiHistory): void {
    try {
      this.store.setItem(CDI_KEY, JSON.stringify(history));
    } catch {
      // Nada a fazer: as contas seguem com o que acabou de chegar
    }
  }
}
