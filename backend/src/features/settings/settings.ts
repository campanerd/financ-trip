import { DomainError } from '../../shared/domain-error';
import { type IsoDate, isIsoDate } from '../../shared/iso-date';
import type { Currency } from '../../shared/money';
import { isCurrency, isRecord } from '../../shared/parse';

export type Settings = {
  // Moeda em que o app inteiro é mostrado (botão € / R$)
  readonly displayCurrency: Currency;
  // Taxa de câmbio em % (IOF, corretora, Wise), somada à cotação
  readonly feePercent: number;
  // Dia do último backup exportado (some quando nunca houve)
  readonly lastBackupAt?: IsoDate;
};

export const defaultSettings: Settings = { displayCurrency: 'BRL', feePercent: 0 };

export function withDisplayCurrency(settings: Settings, currency: Currency): Settings {
  return { ...settings, displayCurrency: currency };
}

export function withFeePercent(settings: Settings, feePercent: number): Settings {
  if (!Number.isFinite(feePercent) || feePercent < 0 || feePercent > 100) {
    throw new DomainError('A taxa de câmbio deve ficar entre 0% e 100%.');
  }
  return { ...settings, feePercent };
}

export function withLastBackup(settings: Settings, date: IsoDate): Settings {
  return { ...settings, lastBackupAt: date };
}

// Ajustes salvos: o que estiver faltando ou estranho volta para o padrão, sem perder o resto
export function parseSettings(raw: unknown): Settings {
  if (!isRecord(raw)) {
    return defaultSettings;
  }
  const fee = raw.feePercent;
  return {
    displayCurrency: isCurrency(raw.displayCurrency)
      ? raw.displayCurrency
      : defaultSettings.displayCurrency,
    feePercent:
      typeof fee === 'number' && Number.isFinite(fee) && fee >= 0 && fee <= 100
        ? fee
        : defaultSettings.feePercent,
    ...(isIsoDate(raw.lastBackupAt) ? { lastBackupAt: raw.lastBackupAt } : {}),
  };
}
