import { describe, expect, it } from 'vitest';
import {
  defaultSettings,
  parseSettings,
  withDisplayCurrency,
  withFeePercent,
  withForeignCurrency,
  withLastBackup,
} from '../../../src/features/settings/settings';
import { DomainError } from '../../../src/shared/domain-error';

describe('settings', () => {
  it('starts in reais, with the euro as the foreign currency and no fee', () => {
    expect(defaultSettings).toEqual({
      displayCurrency: 'BRL',
      foreignCurrency: 'EUR',
      feePercent: 0,
    });
  });

  it('changes the display currency without touching the fee', () => {
    const settings = withFeePercent(defaultSettings, 3.5);

    expect(withDisplayCurrency(settings, 'EUR')).toEqual({
      displayCurrency: 'EUR',
      foreignCurrency: 'EUR',
      feePercent: 3.5,
    });
  });

  it('shows values in any foreign currency, not only the destination one', () => {
    expect(withDisplayCurrency(defaultSettings, 'USD')).toMatchObject({
      displayCurrency: 'USD',
      foreignCurrency: 'EUR',
    });
  });

  it('rejects an unknown display currency', () => {
    expect(() => withDisplayCurrency(defaultSettings, 'XYZ' as 'USD')).toThrow(DomainError);
  });

  it('moves the display to the new foreign currency when it was showing the old one', () => {
    const inEuros = withDisplayCurrency(defaultSettings, 'EUR');

    expect(withForeignCurrency(inEuros, 'USD')).toMatchObject({
      displayCurrency: 'USD',
      foreignCurrency: 'USD',
    });
    expect(withForeignCurrency(defaultSettings, 'USD')).toMatchObject({
      displayCurrency: 'BRL',
      foreignCurrency: 'USD',
    });
  });

  it('keeps showing another currency when the destination one changes', () => {
    const inPounds = withDisplayCurrency(defaultSettings, 'GBP');

    expect(withForeignCurrency(inPounds, 'USD')).toMatchObject({
      displayCurrency: 'GBP',
      foreignCurrency: 'USD',
    });
  });

  it('rejects a fee outside 0% to 100%', () => {
    expect(() => withFeePercent(defaultSettings, -1)).toThrow(DomainError);
    expect(() => withFeePercent(defaultSettings, 101)).toThrow(DomainError);
  });
});

describe('parseSettings', () => {
  it('reads stored settings', () => {
    expect(
      parseSettings({ displayCurrency: 'USD', foreignCurrency: 'USD', feePercent: 2 }),
    ).toEqual({ displayCurrency: 'USD', foreignCurrency: 'USD', feePercent: 2 });
  });

  it('treats settings saved before the currency choice as euros', () => {
    expect(parseSettings({ displayCurrency: 'EUR', feePercent: 2 })).toEqual({
      displayCurrency: 'EUR',
      foreignCurrency: 'EUR',
      feePercent: 2,
    });
  });

  it('falls back to the defaults field by field', () => {
    expect(
      parseSettings({ displayCurrency: 'XYZ', foreignCurrency: 'XYZ', feePercent: 2 }),
    ).toEqual({ ...defaultSettings, feePercent: 2 });
    // A exibição pode ser em outra moeda de fora, que não a do destino
    expect(parseSettings({ displayCurrency: 'GBP', foreignCurrency: 'USD' })).toMatchObject({
      displayCurrency: 'GBP',
      foreignCurrency: 'USD',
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
