import { type Clock } from '../../shared/clock';
import { DomainError } from '../../shared/domain-error';
import { type IsoDate, todayIso } from '../../shared/iso-date';
import { type CdiCache, type CdiHistory, type CdiProvider, oldestCdiDate } from './cdi';

// O CDI sai uma vez por dia útil: buscar mais que isso não traz nada novo
const TWELVE_HOURS = 12 * 60 * 60 * 1000;

export class CdiService {
  private readonly provider: CdiProvider;
  private readonly cache: CdiCache;
  private readonly clock: Clock;

  constructor(provider: CdiProvider, cache: CdiCache, clock: Clock) {
    this.provider = provider;
    this.cache = cache;
    this.clock = clock;
  }

  // O histórico desde `since`. Usa o guardado se for recente e alcançar essa data; senão busca.
  // Sem internet, devolve o último guardado, mesmo antigo.
  async getSince(since: IsoDate): Promise<CdiHistory> {
    const oldest = oldestCdiDate(todayIso(this.clock));
    const wanted = since < oldest ? oldest : since;
    const cached = this.cache.load();
    if (cached && cached.since <= wanted && this.isFresh(cached)) {
      return cached;
    }
    // Não encolhe o que já está guardado: quem precisava de mais tempo continua atendido
    const from = cached && cached.since < wanted && cached.since >= oldest ? cached.since : wanted;
    try {
      const fresh = await this.provider.getSince(from);
      this.cache.save(fresh);
      return fresh;
    } catch {
      if (cached) {
        return cached;
      }
      throw new DomainError('Não foi possível obter o CDI e não há nenhum guardado.');
    }
  }

  private isFresh(history: CdiHistory): boolean {
    const age = this.clock().getTime() - Date.parse(history.fetchedAt);
    return age >= 0 && age <= TWELVE_HOURS;
  }
}
