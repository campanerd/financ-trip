import { describe, expect, it } from 'vitest';
import {
  defaultSettings,
  parseSettings,
  withDisplayCurrency,
  withFeePercent,
  withLastBackup,
} from '../../../src/features/settings/settings';
import { DomainError } from '../../../src/shared/domain-error';

describe('settings', () => {
  it('starts in reais with no fee', () => {
    expect(defaultSettings).toEqual({ displayCurrency: 'BRL', feePercent: 0 });
  });

  it('changes the display currency without touching the fee', () => {
    const settings = withFeePercent(defaultSettings, 3.5);

    expect(withDisplayCurrency(settings, 'EUR')).toEqual({
      displayCurrency: 'EUR',
      feePercent: 3.5,
    });
  });

  it('rejects a fee outside 0% to 100%', () => {
    expect(() => withFeePercent(defaultSettings, -1)).toThrow(DomainError);
    expect(() => withFeePercent(defaultSettings, 101)).toThrow(DomainError);
  });
});

describe('parseSettings', () => {
  it('reads stored settings', () => {
    expect(parseSettings({ displayCurrency: 'EUR', feePercent: 2 })).toEqual({
      displayCurrency: 'EUR',
      feePercent: 2,
    });
  });

  it('falls back to the defaults field by field', () => {
    expect(parseSettings({ displayCurrency: 'USD', feePercent: 2 })).toEqual({
      displayCurrency: 'BRL',
      feePercent: 2,
    });
    expect(parseSettings(undefined)).toEqual(defaultSettings);
  });

  it('remembers the day of the last backup and keeps it when loading', () => {
    const settings = withLastBackup(defaultSettings, '2026-12-02');

    expect(settings.lastBackupAt).toBe('2026-12-02');
    expect(parseSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
  });

  it('ignores a broken backup date', () => {
    expect(parseSettings({ ...defaultSettings, lastBackupAt: 'ontem' })).toEqual(defaultSettings);
  });
});
