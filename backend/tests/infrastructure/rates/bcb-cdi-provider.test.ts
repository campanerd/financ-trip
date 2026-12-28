import { describe, expect, it } from 'vitest';
import { BcbCdiProvider } from '../../../src/infrastructure/rates/bcb-cdi-provider';
import { DomainError } from '../../../src/shared/domain-error';

const clock = () => new Date('2026-12-28T12:00:00.000Z');

describe('BcbCdiProvider', () => {
  it('reads one rate per day and keeps the changes', async () => {
    let requested = '';
    const provider = new BcbCdiProvider(async (url) => {
      requested = url;
      return [
        { data: '08/12/2026', valor: '13.90' },
        { data: '09/12/2026', valor: '13.90' },
        { data: '10/12/2026', valor: '13.65' },
      ];
    }, clock);

    expect(await provider.getSince('2026-12-18')).toEqual({
      since: '2026-12-18',
      points: [
        { from: '2026-12-08', percent: 13.9 },
        { from: '2026-12-10', percent: 13.65 },
      ],
      fetchedAt: '2026-12-28T12:00:00.000Z',
    });
    // Dez dias a mais para trás: num fim de semana sozinho a série não tem valor
    expect(decodeURIComponent(requested)).toContain('dataInicial=08/12/2026');
  });

  it('ignores a day it cannot read', async () => {
    const provider = new BcbCdiProvider(
      async () => [{ data: '08/12/2026', valor: '' }, null, { data: '09/12/2026', valor: '13.65' }],
      clock,
    );
    expect((await provider.getSince('2026-12-01')).points).toEqual([
      { from: '2026-12-09', percent: 13.65 },
    ]);
  });

  it('rejects a response without any rate', async () => {
    const provider = new BcbCdiProvider(async () => ({ erro: { statusCode: 404 } }), clock);
    await expect(provider.getSince('2026-12-01')).rejects.toThrow(DomainError);
  });
});
