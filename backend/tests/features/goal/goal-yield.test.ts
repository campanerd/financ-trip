import { describe, expect, it } from 'vitest';
import {
  annualPercent,
  createGoalYield,
  growthBetween,
  monthlyGrowth,
  parseGoalYield,
} from '../../../src/features/goal/goal-yield';
import type { CdiHistory } from '../../../src/features/rates/cdi';
import { DomainError } from '../../../src/shared/domain-error';

const cdi: CdiHistory = {
  since: '2026-01-01',
  points: [
    { from: '2026-01-01', percent: 15 },
    { from: '2026-07-01', percent: 13.65 },
  ],
  fetchedAt: '2026-12-28T12:00:00.000Z',
};
const annual = (percent: number) => createGoalYield('annual', percent);
const ofCdi = (percent: number) => createGoalYield('cdi', percent);

describe('goal yield', () => {
  it('grows by the whole annual rate in a year', () => {
    expect(growthBetween(annual(12), '2026-01-01', '2027-01-01', undefined)).toBeCloseTo(1.12, 10);
  });

  it('grows by the CDI of each period', () => {
    const oneRate = { ...cdi, points: cdi.points.slice(0, 1) };
    expect(growthBetween(ofCdi(100), '2026-01-01', '2027-01-01', oneRate)).toBeCloseTo(1.15, 10);

    // 181 dias a 15% e 184 dias a 13,65%
    expect(growthBetween(ofCdi(100), '2026-01-01', '2027-01-01', cdi)).toBeCloseTo(
      1.15 ** (181 / 365) * 1.1365 ** (184 / 365),
      10,
    );
  });

  it('does not grow without a rate, without the CDI or in no time', () => {
    expect(growthBetween(undefined, '2026-01-01', '2027-01-01', cdi)).toBe(1);
    expect(growthBetween(ofCdi(100), '2026-01-01', '2027-01-01', undefined)).toBe(1);
    expect(growthBetween(annual(12), '2026-01-01', '2026-01-01', cdi)).toBe(1);
  });

  it('tells the rate of today per year', () => {
    expect(annualPercent(annual(12), undefined)).toBe(12);
    expect(annualPercent(ofCdi(100), cdi)).toBeCloseTo(13.65, 10);
    // O percentual incide sobre o que o CDI rende por dia, como nos bancos
    expect(annualPercent(ofCdi(110), cdi)).toBeCloseTo(15.11, 2);
    expect(annualPercent(ofCdi(100), undefined)).toBeUndefined();
    expect(annualPercent(undefined, cdi)).toBeUndefined();
  });

  it('gives the growth of one month, and none while the rate is unknown', () => {
    expect(monthlyGrowth(annual(12), undefined) ** 12).toBeCloseTo(1.12, 10);
    expect(monthlyGrowth(ofCdi(100), undefined)).toBe(1);
    expect(monthlyGrowth(undefined, cdi)).toBe(1);
  });

  it('rejects a rate out of range', () => {
    expect(() => ofCdi(0)).toThrow(DomainError);
    expect(() => ofCdi(501)).toThrow('entre 0% e 500%');
    expect(() => annual(Number.NaN)).toThrow(DomainError);
    expect(() => parseGoalYield({ kind: 'daily', percent: 1 })).toThrow(DomainError);
  });

  it('reads what was saved, or nothing', () => {
    expect(parseGoalYield({ kind: 'cdi', percent: 102 })).toEqual({ kind: 'cdi', percent: 102 });
    expect(parseGoalYield(undefined)).toBeUndefined();
  });
});
