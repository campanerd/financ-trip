import { describe, expect, it } from 'vitest';
import {
  type CdiCache,
  type CdiHistory,
  cdiPeriods,
  compressCdi,
  latestCdi,
} from '../../../src/features/rates/cdi';
import { CdiService } from '../../../src/features/rates/cdi-service';
import { DomainError } from '../../../src/shared/domain-error';

const history: CdiHistory = {
  since: '2026-01-01',
  points: [
    { from: '2026-01-02', percent: 15 },
    { from: '2026-03-10', percent: 14 },
  ],
  fetchedAt: '2026-12-01T12:00:00.000Z',
};

describe('CDI history', () => {
  it('keeps only the days on which the rate changed, oldest first', () => {
    expect(
      compressCdi([
        { from: '2026-01-06', percent: 14 },
        { from: '2026-01-05', percent: 15 },
        { from: '2026-01-02', percent: 15 },
        { from: '2026-01-07', percent: 14 },
      ]),
    ).toEqual([
      { from: '2026-01-02', percent: 15 },
      { from: '2026-01-06', percent: 14 },
    ]);
  });

  it('gives the most recent rate', () => {
    expect(latestCdi(history)).toBe(14);
    expect(latestCdi(undefined)).toBeUndefined();
  });

  it('splits a period by the rate of each time', () => {
    expect(cdiPeriods(history, '2026-03-01', '2026-03-20')).toEqual([
      { days: 9, percent: 15 },
      { days: 10, percent: 14 },
    ]);
  });

  it('uses the first known rate before the history starts', () => {
    expect(cdiPeriods(history, '2025-12-23', '2026-01-02')).toEqual([{ days: 10, percent: 15 }]);
  });

  it('uses the last rate after the history ends, and nothing for an empty period', () => {
    expect(cdiPeriods(history, '2026-12-01', '2026-12-31')).toEqual([{ days: 30, percent: 14 }]);
    expect(cdiPeriods(history, '2026-03-20', '2026-03-20')).toEqual([]);
  });
});

function setUp(options: { cached?: CdiHistory; now: string; offline?: boolean }) {
  const asked: string[] = [];
  let saved = options.cached;
  const cache: CdiCache = {
    load: () => saved,
    save: (value) => {
      saved = value;
    },
  };
  const service = new CdiService(
    {
      getSince: async (since) => {
        asked.push(since);
        if (options.offline) {
          throw new Error('sem internet');
        }
        return { ...history, since, fetchedAt: options.now };
      },
    },
    cache,
    () => new Date(options.now),
  );
  return { service, asked, saved: () => saved };
}

describe('CDI service', () => {
  it('fetches the history once and keeps it', async () => {
    const { service, asked, saved } = setUp({ now: '2026-12-01T12:00:00.000Z' });

    await service.getSince('2026-02-01');
    await service.getSince('2026-05-01');

    expect(asked).toEqual(['2026-02-01']);
    expect(saved()?.since).toBe('2026-02-01');
  });

  it('fetches again when the saved one is old or does not go back far enough', async () => {
    const old = setUp({ cached: history, now: '2026-12-02T12:00:00.000Z' });
    await old.service.getSince('2026-05-01');
    // Continua do mesmo começo, para não encolher o histórico guardado
    expect(old.asked).toEqual(['2026-01-01']);

    const short = setUp({ cached: history, now: '2026-12-01T13:00:00.000Z' });
    await short.service.getSince('2025-06-01');
    expect(short.asked).toEqual(['2025-06-01']);
  });

  it('asks for at most 10 years, the limit of the Banco Central', async () => {
    const { service, asked } = setUp({ now: '2026-12-01T12:00:00.000Z' });
    await service.getSince('2001-01-01');
    expect(asked[0] > '2016-12-01').toBe(true);
  });

  it('uses the saved history without internet, and fails without one', async () => {
    const saved = setUp({ cached: history, now: '2026-12-20T12:00:00.000Z', offline: true });
    expect(await saved.service.getSince('2026-05-01')).toEqual(history);

    const empty = setUp({ now: '2026-12-20T12:00:00.000Z', offline: true });
    await expect(empty.service.getSince('2026-05-01')).rejects.toThrow(DomainError);
  });
});
