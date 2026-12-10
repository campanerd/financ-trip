import { describe, expect, it } from 'vitest';
import { APP_DATA_VERSION, emptyAppData } from '../../../src/features/data/app-data';
import {
  backupFileName,
  backupOverdue,
  daysWithoutBackup,
  exportBackup,
  importBackup,
} from '../../../src/features/data/backup';
import { createTransaction } from '../../../src/features/ledger/transaction';
import { withFeePercent, withLastBackup } from '../../../src/features/settings/settings';
import { money } from '../../../src/shared/money';
import { DomainError } from '../../../src/shared/domain-error';
import { dataFromVersion1 } from '../../fixtures/data-from-version-1';

const clock = () => new Date(2026, 11, 1, 23, 30);

describe('backup', () => {
  it('imports exactly what was exported', () => {
    const data = { ...emptyAppData(), settings: withFeePercent(emptyAppData().settings, 3) };

    expect(importBackup(exportBackup(data, clock))).toEqual(data);
  });

  it('still imports a backup made by the first version, as a trip goal', () => {
    const file = JSON.stringify({
      app: 'MetaTrip',
      exportedAt: '2026-12-01T12:00:00.000Z',
      data: dataFromVersion1,
    });

    const data = importBackup(file);

    expect(data.version).toBe(APP_DATA_VERSION);
    expect(data.goals.map((goal) => goal.type)).toEqual(['trip']);
    expect(data.trip.months).toBe(8);
    expect(data.transactions).toHaveLength(1);
  });

  it('marks the file as a MetaTrip backup', () => {
    expect(JSON.parse(exportBackup(emptyAppData(), clock)).app).toBe('MetaTrip');
  });

  it('rejects text that is not JSON', () => {
    expect(() => importBackup('não é json')).toThrow(DomainError);
  });

  it('rejects JSON from another app', () => {
    expect(() => importBackup(JSON.stringify({ app: 'Outro', data: {} }))).toThrow(DomainError);
  });

  it('names the file with the local date', () => {
    expect(backupFileName(clock)).toBe('metatrip-backup-2026-12-01.json');
  });

  describe('reminder', () => {
    const spent = (date: string) =>
      createTransaction({ id: date, kind: 'expense', amount: money(1000, 'BRL'), date });
    const withTransactions = (...dates: string[]) => ({
      ...emptyAppData(),
      transactions: dates.map(spent),
    });

    it('stays quiet while there is nothing to protect', () => {
      expect(daysWithoutBackup(emptyAppData(), '2026-12-02')).toBeUndefined();
      expect(backupOverdue(emptyAppData(), '2026-12-02')).toBe(false);
    });

    it('counts from the oldest transaction when there was never a backup', () => {
      const data = withTransactions('2026-11-20', '2026-10-31', '2026-12-01');

      expect(daysWithoutBackup(data, '2026-11-30')).toBe(30);
      expect(backupOverdue(data, '2026-11-30')).toBe(false);
      expect(backupOverdue(data, '2026-12-01')).toBe(true);
    });

    it('counts from the last backup once there is one', () => {
      const data = withTransactions('2026-01-10');
      const backedUp = { ...data, settings: withLastBackup(data.settings, '2026-11-25') };

      expect(daysWithoutBackup(backedUp, '2026-12-02')).toBe(7);
      expect(backupOverdue(backedUp, '2026-12-02')).toBe(false);
      expect(backupOverdue(backedUp, '2026-12-26')).toBe(true);
    });
  });
});
