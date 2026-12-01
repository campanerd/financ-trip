import { describe, expect, it } from 'vitest';
import { emptyAppData } from '../../../src/features/data/app-data';
import { backupFileName, exportBackup, importBackup } from '../../../src/features/data/backup';
import { withFeePercent } from '../../../src/features/settings/settings';
import { DomainError } from '../../../src/shared/domain-error';

const clock = () => new Date(2026, 11, 1, 23, 30);

describe('backup', () => {
  it('imports exactly what was exported', () => {
    const data = { ...emptyAppData(), settings: withFeePercent(emptyAppData().settings, 3) };

    expect(importBackup(exportBackup(data, clock))).toEqual(data);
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
});
